const db = require("./src/config/db");

db.query(
  "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = $1 ORDER BY ordinal_position",
  ["User"]
)
.then(rows => console.table(rows))
.catch(error => console.error("DATABASE ERROR:", error))
.finally(() => db.pool.end());
