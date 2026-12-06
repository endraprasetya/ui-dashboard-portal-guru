import 'server-only'

import mysql from 'mysql2/promise'

const globalForPool = globalThis as unknown as {
  __portalGuruMysqlPool?: mysql.Pool
}

function createPool() {
  const host = process.env.DB_HOST
  const port = Number(process.env.DB_PORT || '3306')
  const user = process.env.DB_USER
  const password = process.env.DB_PASSWORD
  const database = process.env.DB_NAME

  if (!host || !user || database == null || database === '') {
    throw new Error('Variabel DB_HOST, DB_USER, dan DB_NAME wajib diisi untuk koneksi MySQL.')
  }

  return mysql.createPool({
    host,
    port,
    user,
    password: password ?? '',
    database,
    waitForConnections: true,
    connectionLimit: 10,
    maxIdle: 5,
    idleTimeout: 60_000,
    enableKeepAlive: true,
    dateStrings: true,
    charset: 'utf8mb4_unicode_ci',
  })
}

export function getPool(): mysql.Pool {
  if (!globalForPool.__portalGuruMysqlPool) {
    globalForPool.__portalGuruMysqlPool = createPool()
  }
  return globalForPool.__portalGuruMysqlPool
}