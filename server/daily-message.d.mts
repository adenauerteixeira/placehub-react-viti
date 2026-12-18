export type DailyMessage = { text: string; reference: string; source: string }
export function getDailyMessage(): Promise<DailyMessage>
