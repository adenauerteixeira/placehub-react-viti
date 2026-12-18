export const PROFILE_AVATAR_MAX_MB = 5
export const PROFILE_AVATAR_MAX_BYTES = PROFILE_AVATAR_MAX_MB * 1024 * 1024

export function isProfileAvatarSizeAllowed(bytes: number): boolean {
  return bytes >= 0 && bytes <= PROFILE_AVATAR_MAX_BYTES
}
