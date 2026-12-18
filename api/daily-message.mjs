import { getDailyMessage } from '../server/daily-message.mjs'
export default async function handler(_request, response) {
  const message = await getDailyMessage()
  response.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600')
  response.status(200).json(message)
}
