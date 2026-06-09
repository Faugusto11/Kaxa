import { createPool } from "mariadb";

export const db = createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  connectionLimit: 5,
  bigIntAsNumber: true,
  insertIdAsNumber: true,
  decimalAsNumber: true,
  multipleStatements: true
});
