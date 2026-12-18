import { describe, expect, it } from 'vitest'
import { isProfileAvatarSizeAllowed, PROFILE_AVATAR_MAX_BYTES } from '../../src/features/auth/profile-avatar-limits'

describe('limite da foto de perfil', () => {
  it('aceita até 5 MB e rejeita arquivos maiores', () => {
    expect(PROFILE_AVATAR_MAX_BYTES).toBe(5 * 1024 * 1024)
    expect(isProfileAvatarSizeAllowed(PROFILE_AVATAR_MAX_BYTES)).toBe(true)
    expect(isProfileAvatarSizeAllowed(PROFILE_AVATAR_MAX_BYTES + 1)).toBe(false)
  })
})
