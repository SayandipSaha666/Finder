import { profileRepository } from '../repositories/profile.repository.js'
import type { ProfileInput } from '../schema/profile.schema.js'

export const profileService = {
  get: () => profileRepository.find(),
  save: (input: ProfileInput) => profileRepository.save(input),
}
