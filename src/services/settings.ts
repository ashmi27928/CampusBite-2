import { supabase } from '@/lib/supabase'

export async function getAllowedEmailDomains(): Promise<string[]> {
  const { data, error } = await supabase.from('platform_settings').select('value').eq('key', 'allowed_email_domains').maybeSingle()
  if (error) throw error
  return (data?.value ?? '').split(',').map((d: string) => d.trim().toLowerCase().replace(/^@/, '')).filter(Boolean)
}
