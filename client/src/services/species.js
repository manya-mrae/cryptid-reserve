import * as http from './http.js'

export const list = () => http.get('/species')
