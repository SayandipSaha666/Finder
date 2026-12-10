import type { Router } from 'express'
import { profileController } from '../controllers/profile.controller.js'

export const createProfileRoutes = (router: Router): void => {
  router.get('/profile', profileController.get)
  router.put('/profile', profileController.save)
  router.get('/profile/preferences', profileController.getPreferences)
  router.put('/profile/preferences', profileController.savePreferences)
}
