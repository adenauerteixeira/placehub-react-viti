import { X509Certificate, randomBytes } from 'node:crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { access, mkdtemp, readFile, rename, rmdir, unlink, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { isIP } from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const run = promisify(execFile)
const opensslConfig = fileURLToPath(new URL('../scripts/openssl-local.cnf', import.meta.url))
const slugPattern = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/
const localHostPattern = /^(?:localhost|app\.localhost|127\.0\.0\.1)(?::\d+)?$/i

export function isLocalCertificateRequest(request) {
  const address = request.socket.remoteAddress
  const loopback = address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1'
  const authority = request.headers[':authority']
  const host = request.headers.host ?? authority
  if (authority && request.headers.host && authority.toLowerCase() !== request.headers.host.toLowerCase()) return false
  const origin = request.headers.origin
  if (!loopback || !host || !localHostPattern.test(host) || !origin) return false
  try {
    const url = new URL(origin)
    return url.protocol === 'https:' && url.host.toLowerCase() === host.toLowerCase()
      && (!request.headers['sec-fetch-site'] || request.headers['sec-fetch-site'] === 'same-origin')
      && request.headers['x-placehub-local'] === 'certificate'
  } catch {
    return false
  }
}

export function tenantCertificateNames(certificate, slug) {
  if (typeof slug !== 'string' || !slugPattern.test(slug)) throw new Error('Subdomínio local inválido. Use até 63 caracteres.')
  const names = (certificate.subjectAltName ?? '').split(', ').filter(Boolean).map((entry) => {
    if (entry.startsWith('DNS:')) {
      const dns = entry.slice(4)
      if (!/^(?:[a-z0-9-]+\.)*localhost$/i.test(dns)) throw new Error('O certificado contém um nome não local.')
      return 'DNS:' + dns.toLowerCase()
    }
    if (entry.startsWith('IP Address:') && isIP(entry.slice(11))) return 'IP:' + entry.slice(11)
    throw new Error('O certificado contém um nome não reconhecido.')
  })
  return [...new Set([...names, 'DNS:' + slug + '.localhost'])]
}

export async function issueTenantCertificate(directory, slug, reload, openssl = 'openssl') {
  const certPath = path.join(directory, 'server.crt')
  const keyPath = path.join(directory, 'server.key')
  const caKey = path.join(directory, 'placehub-local-ca.key')
  const caPath = ['placehub-local-ca.crt', 'placehub-local-ca.txt']
    .map((name) => path.join(directory, name)).find(existsSync)
  if (!caPath) throw new Error('Autoridade local não encontrada.')
  await Promise.all([access(keyPath), access(caKey)])
  const previous = await readFile(certPath)
  const ca = new X509Certificate(await readFile(caPath))
  const remaining = Math.floor((Date.parse(ca.validTo) - Date.now()) / 86400000)
  if (!ca.ca || remaining < 1 || Date.parse(ca.validFrom) > Date.now()) throw new Error('A autoridade local está inválida ou expirada.')
  const current = new X509Certificate(previous)
  const names = tenantCertificateNames(current, slug)
  if (names.length > 200) throw new Error('O certificado atingiu o limite de nomes locais.')
  if (current.checkHost(slug + '.localhost') && Date.parse(current.validTo) > Date.now()) return { alreadyIncluded: true }

  const temp = await mkdtemp(path.join(directory, 'tenant-cert-'))
  const csr = path.join(temp, 'server.csr')
  const ext = path.join(temp, 'extensions.cnf')
  const next = path.join(temp, 'server.crt')
  let replaced = false
  try {
    await writeFile(ext, 'basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=' + names.join(',') + '\n')
    await run(openssl, ['req', '-config', opensslConfig, '-new', '-key', keyPath, '-out', csr, '-subj', '/CN=PlaceHub Local'])
    await run(openssl, ['x509', '-req', '-in', csr, '-CA', caPath, '-CAkey', caKey,
      '-set_serial', '0x' + randomBytes(16).toString('hex'), '-out', next, '-days', String(Math.min(90, remaining)),
      '-sha256', '-extfile', ext])
    const certificate = await readFile(next)
    const parsed = new X509Certificate(certificate)
    if (!parsed.verify(ca.publicKey) || !parsed.checkHost(slug + '.localhost')) throw new Error('Falha na validação do certificado emitido.')
    await rename(next, certPath)
    replaced = true
    await reload(certificate)
    return { alreadyIncluded: false }
  } catch (error) {
    if (replaced) {
      await writeFile(certPath, previous)
      await reload(previous)
    }
    throw error
  } finally {
    for (const file of [csr, ext, next]) await unlink(file).catch(() => {})
    await rmdir(temp).catch(() => {})
  }
}

export function localTenantCertificatePlugin(directory) {
  let busy = false
  return {
    name: 'placehub-local-tenant-certificate',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        if (request.url?.split('?')[0] !== '/api/local/tenant-certificate') return next()
        const reply = (status, data) => {
          response.statusCode = status
          response.setHeader('Content-Type', 'application/json; charset=utf-8')
          response.setHeader('Cache-Control', 'no-store')
          response.end(JSON.stringify(data))
        }
        if (request.method !== 'POST' || !isLocalCertificateRequest(request)) return reply(403, { error: 'Ação disponível apenas no console local HTTPS.' })
        const httpsServer = server.httpServer
        if (!directory || !httpsServer || !('setSecureContext' in httpsServer)) return reply(503, { error: 'HTTPS local indisponível.' })
        if (busy) return reply(409, { error: 'Outra emissão está em andamento. Tente novamente.' })
        let body = ''
        try {
          for await (const chunk of request) {
            body += chunk.toString()
            if (body.length > 512) return reply(413, { error: 'Solicitação muito grande.' })
          }
          const { slug } = JSON.parse(body)
          if (typeof slug !== 'string' || !slugPattern.test(slug)) return reply(400, { error: 'Subdomínio local inválido. Use até 63 caracteres.' })
          if (busy) return reply(409, { error: 'Outra emissão está em andamento. Tente novamente.' })
          busy = true
          try {
            const result = await issueTenantCertificate(directory, slug, async (cert) => {
              const key = await readFile(path.join(directory, 'server.key'))
              httpsServer.setSecureContext({ key, cert })
            })
            reply(200, result)
          } finally {
            busy = false
          }
        } catch {
          reply(500, { error: 'Não foi possível emitir o certificado local. Verifique a autoridade, a chave e o OpenSSL no servidor.' })
        }
      })
    },
  }
}
