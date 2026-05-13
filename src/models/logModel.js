const db = require('../../config/db');

const LogModel = {
    // Fungsi untuk menambah log baru
    createLog: (status, nilai_level, callback) => {
        const sql = "INSERT INTO logs_deteksi (status, nilai_level) VALUES (?, ?)";
        db.query(sql, [status, nilai_level], callback);
    },
    
    // Fungsi untuk mengambil data log histori
    getLogs: (callback) => {
        const sql = "SELECT * FROM logs_deteksi ORDER BY waktu_deteksi DESC LIMIT 10";
        db.query(sql, callback);
    }
};

module.exports = LogModel;