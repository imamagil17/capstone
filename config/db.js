const mysql = require('mysql2');

const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',      // Sesuaikan dengan user XAMPP Anda
    password: '',      // Kosongkan jika pakai XAMPP default
    database: 'flood_monitoring'
});

db.connect((err) => {
    if (err) {
        console.error('Koneksi database gagal:', err);
        return;
    }
    console.log('Terkoneksi ke database MySQL!');
});

module.exports = db;