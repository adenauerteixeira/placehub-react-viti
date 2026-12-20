import { describe, expect, it } from 'vitest'
import { isLocalCertificateRequest, tenantCertificateNames } from '../../server/local-tenant-certificate.mjs'

const request = (overrides = {}) => ({
  socket: { remoteAddress: '127.0.0.1' },
  headers: { host: 'app.localhost:5174', origin: 'https://app.localhost:5174',
    'x-placehub-local': 'certificate', 'sec-fetch-site': 'same-origin' },
  ...overrides,
})

describe('certificado local de tenants', () => {
  it('preserva os nomes existentes e adiciona apenas o subdomínio local', () => {
    const cert = { subjectAltName: 'IP Address:127.0.0.1, DNS:localhost, DNS:casah.localhost' }
    expect(tenantCertificateNames(cert, 'casarossi')).toEqual([
      'IP:127.0.0.1', 'DNS:localhost', 'DNS:casah.localhost', 'DNS:casarossi.localhost',
    ])
    expect(tenantCertificateNames(cert, 'casah')).toHaveLength(3)
  })

  it('rejeita nomes externos, inválidos ou longos', () => {
    const cert = { subjectAltName: 'DNS:localhost' }
    for (const slug of ['example.com', '../admin', '-test', 'a'.repeat(64)]) {
      expect(() => tenantCertificateNames(cert, slug)).toThrow()
    }
    expect(() => tenantCertificateNames({ subjectAltName: 'DNS:example.com' }, 'test')).toThrow()
  })

  it('aceita apenas solicitações de mesma origem no loopback', () => {
    expect(isLocalCertificateRequest(request())).toBe(true)
    expect(isLocalCertificateRequest(request({ headers: {
      ':authority': 'app.localhost:5174', origin: 'https://app.localhost:5174',
      'x-placehub-local': 'certificate', 'sec-fetch-site': 'same-origin',
    } }))).toBe(true)
    expect(isLocalCertificateRequest(request({ headers: {
      ...request().headers, ':authority': 'evil.example:5174',
    } }))).toBe(false)
    expect(isLocalCertificateRequest(request({ socket: { remoteAddress: '192.168.1.10' } }))).toBe(false)
    expect(isLocalCertificateRequest(request({ headers: { ...request().headers, origin: 'https://evil.example' } }))).toBe(false)
    expect(isLocalCertificateRequest(request({ headers: { ...request().headers, 'x-placehub-local': '' } }))).toBe(false)
    expect(isLocalCertificateRequest(request({ headers: { ...request().headers, host: 'evil.example:5174', origin: 'https://evil.example:5174' } }))).toBe(false)
  })
})
