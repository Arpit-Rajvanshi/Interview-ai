import sqlite3

try:
    conn = sqlite3.connect("interviewiq.db")
    cursor = conn.cursor()
    cursor.execute("CREATE TABLE IF NOT EXISTS test (id INTEGER PRIMARY KEY, name TEXT)")
    cursor.execute("INSERT INTO test (name) VALUES ('hello')")
    conn.commit()
    print("Rows in test:", cursor.execute("SELECT * FROM test").fetchall())
    conn.close()
    
    # Reopen to verify persistence
    conn = sqlite3.connect("interviewiq.db")
    print("Reopened rows in test:", conn.execute("SELECT * FROM test").fetchall())
    conn.close()
except Exception as e:
    print("Error:", e)
