import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { db } from "../utils/banco.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function run() {
  try {
    const sqlPath = path.join(__dirname, "seed.sql");
    const sql = fs.readFileSync(sqlPath, "utf8");

    await db.query(sql);

    console.log("Seed executada com sucesso");

    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

run();