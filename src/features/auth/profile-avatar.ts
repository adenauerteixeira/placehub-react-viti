import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Profile } from './use-profile'
import { isProfileAvatarSizeAllowed, PROFILE_AVATAR_MAX_MB } from './profile-avatar-limits'

const BUCKET = 'user-avatars'
const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp'])

export function useProfileAvatarUrl(path: string | null, updatedAt: string | null) {
  return useQuery({
    queryKey: ['profile-avatar-url', path, updatedAt],
    enabled: !!path,
    staleTime: 45 * 60 * 1000,
    queryFn: async (): Promise<string | null> => {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path!, 60 * 60)
      if (error) throw error
      return data.signedUrl
    },
  })
}

export function useUploadProfileAvatar() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ profile, file }: { profile: Profile; file: File }) => {
      if (!ALLOWED_TYPES.has(file.type)) throw new Error('Envie uma imagem PNG, JPEG ou WebP.')
      if (!isProfileAvatarSizeAllowed(file.size)) throw new Error('A imagem deve ter no máximo ' + PROFILE_AVATAR_MAX_MB + ' MB.')

      // Cada envio recebe um caminho novo para evitar imagens antigas em cache.
      const path = profile.id + '/avatar-' + crypto.randomUUID()
      const { error: uploadError } = await supabase.storage.from(BUCKET)
        .upload(path, file, { contentType: file.type })
      if (uploadError) throw uploadError

      const { data, error: updateError } = await supabase.from('profiles')
        .update({ avatar_path: path }).eq('id', profile.id).select('avatar_path, updated_at').single()
      if (updateError) {
        await supabase.storage.from(BUCKET).remove([path])
        throw updateError
      }
      if (profile.avatar_path && profile.avatar_path !== path) {
        await supabase.storage.from(BUCKET).remove([profile.avatar_path])
      }
      return data
    },
    onSuccess: async (updated, { profile }) => {
      queryClient.setQueryData<Profile>(['profile', profile.id], (current) => current ? { ...current, ...updated } : current)
      await queryClient.invalidateQueries({ queryKey: ['profile', profile.id] })
    },
  })
}

export function useRemoveProfileAvatar() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (profile: Profile) => {
      const { data, error } = await supabase.from('profiles')
        .update({ avatar_path: null }).eq('id', profile.id).select('avatar_path, updated_at').single()
      if (error) throw error
      if (profile.avatar_path) await supabase.storage.from(BUCKET).remove([profile.avatar_path])
      return data
    },
    onSuccess: async (updated, profile) => {
      queryClient.setQueryData<Profile>(['profile', profile.id], (current) => current ? { ...current, ...updated } : current)
      await queryClient.invalidateQueries({ queryKey: ['profile', profile.id] })
    },
  })
}
