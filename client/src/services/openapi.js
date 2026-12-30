import * as http from './http.js'

// The contract (the dev server reads it from the repository), and (mock and TEST_MODE only) which operations were called.
export const getSpec = () => http.get('/openapi.json')
export const getCoverage = () => http.get('/__coverage')
