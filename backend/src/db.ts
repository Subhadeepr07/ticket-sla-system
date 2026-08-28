import { Pool } from "pg";
import dotenv from "dotenv";

dotenv.config();

const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: Number(process.env.DB_PORT),
    connectionTimeoutMillis: 5000
});

async function connectDatabase() {
    try {
        const client = await pool.connect();

        console.log("Database connected successfully");

        client.release();
    } catch (error) {
        console.error("Database connection failed:", error);
    }
}

connectDatabase();

export default pool;