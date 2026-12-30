import * as http from './http.js'

export const list = () => http.get('/habitats')

export const rename = () => {
  throw new Error('Not implemented yet [02-80]: PATCH /habitats/{id}')
}
