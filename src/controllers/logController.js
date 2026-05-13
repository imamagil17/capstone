const LogModel = require('../models/logModel');

const LogController = {
    // Menangani request POST (Simpan Data)
    addLog: (req, res) => {
        const { status, nilai_level } = req.body;
        LogModel.createLog(status, nilai_level, (err, result) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ message: "Log berhasil disimpan!", id: result.insertId });
        });
    },

    // Menangani request GET (Ambil Data)
    getLogs: (req, res) => {
        LogModel.getLogs((err, results) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json(results);
        });
    }
};

module.exports = LogController;