import * as http from './http.js'

export const list = () => http.get('/creatures')

export const get = (id) => http.get(`/creatures/${id}`)

export const adopt = (speciesId, habitatId, name) =>
  http.post('/creatures', { speciesId, habitatId, name })

export const feed = (id) => http.post(`/creatures/${id}/feed`)

export const rename = (id, name) => http.patch(`/creatures/${id}`, { name })

export const release = (id) => http.del(`/creatures/${id}`)

export const moveTo = () => {
  throw new Error('Not implemented yet [03-84]: PATCH /creatures/{id} with a habitat')
}
