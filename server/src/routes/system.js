import { Router } from 'express'

// Until 04-10 the server has no /health and no /info: both answer 404.
export function systemRoutes() {
  return Router()
}
