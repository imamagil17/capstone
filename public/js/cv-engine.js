const video = document.getElementById('webcam');
const canvasOutput = document.getElementById('canvas-output');
const btnStart = document.getElementById('btn-start');
const statusCard = document.getElementById('status-card');
const statusText = document.getElementById('status-text');
const levelPercent = document.getElementById('level-percent');
const levelBar = document.getElementById('level-bar');
const logTableBody = document.getElementById('log-table-body');
const placeholder = document.getElementById('camera-placeholder');

let streaming = false;
let src, gray, mask, cap;
let lastLogTime = 0;

// Dipanggil saat library OpenCV selesai dimuat
function onOpenCvReady() {
    btnStart.innerText = "MULAI DETEKSI";
    btnStart.disabled = false;
    console.log("OpenCV.js siap digunakan!");
}

// Update UI (Indikator Warna & Teks)
function updateMonitoringUI(level) {
    levelPercent.innerText = level;
    levelBar.style.width = `${level}%`;
    statusCard.classList.remove('status-waspada', 'status-siaga', 'status-awas');

    if (level <= 35) {
        statusText.innerText = "WASPADA";
        statusCard.classList.add('status-waspada');
    } else if (level <= 70) {
        statusText.innerText = "SIAGA";
        statusCard.classList.add('status-siaga');
    } else {
        statusText.innerText = "AWAS";
        statusCard.classList.add('status-awas');
    }
}

// Tambah log ke tabel dan KIRIM KE SERVER (Backend)
async function addLogToTable(level) {
    const now = Date.now();
    // Batasi pengiriman agar tidak spam database (1 log per 5 detik)
    if (now - lastLogTime < 5000) return; 
    lastLogTime = now;

    let status = level <= 35 ? "Waspada" : (level <= 70 ? "Siaga" : "Awas");

    try {
        // Kirim data ke API Backend (pastikan server.js berjalan)
        const response = await fetch('http://localhost:3000/api/logs', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: status, nilai_level: level })
        });
        
        await response.json();
        
        // Perbarui tampilan tabel di frontend setelah berhasil disimpan
        updateTableUI(status, level);

    } catch (error) {
        console.error("Gagal mengirim data ke server. Pastikan Node.js berjalan.", error);
        // Tetap tampilkan di tabel UI meski gagal kirim ke server (sebagai fallback)
        updateTableUI(status, level);
    }
}

// Fungsi pembantu untuk menggambar baris tabel di HTML
function updateTableUI(status, level) {
    const date = new Date();
    const timeStr = date.getHours().toString().padStart(2, '0') + ":" + date.getMinutes().toString().padStart(2, '0') + ":" + date.getSeconds().toString().padStart(2, '0');
    
    let colorClass = status === "Waspada" ? "text-yellow-500" : (status === "Siaga" ? "text-orange-500" : "text-red-500");

    const row = `
        <tr class="hover:bg-gray-800/50 transition-colors border-b border-gray-800">
            <td class="px-6 py-4 text-sm text-gray-400">${timeStr}</td>
            <td class="px-6 py-4 text-sm font-bold ${colorClass}">${status.toUpperCase()}</td>
            <td class="px-6 py-4 text-sm text-gray-300">${level}%</td>
        </tr>
    `;
    logTableBody.insertAdjacentHTML('afterbegin', row);
}

// Proses Deteksi Frame per Frame dengan ZONA SENSOR TENGAH
function processVideo() {
    if (!streaming) return;

    try {
        cap.read(src);
        
        // 1. Tentukan Zona Sensor (Kolom vertikal di tengah layar)
        // Lebar sensor 100 pixel, agar baju hitam di pinggir layar diabaikan
        let sensorWidth = 100;
        let sensorX = Math.floor((video.width - sensorWidth) / 2);
        let sensorRect = new cv.Rect(sensorX, 0, sensorWidth, video.height);

        // 2. Potong gambar (Crop) khusus untuk zona sensor saja
        let roiMat = src.roi(sensorRect);

        // 3. Grayscale & Threshold HANYA pada zona sensor
        cv.cvtColor(roiMat, gray, cv.COLOR_RGBA2GRAY, 0);
        
        // Mencari benda gelap di area sensor (Batas gelap = 60)
        cv.threshold(gray, mask, 60, 255, cv.THRESH_BINARY_INV); 

        let contours = new cv.MatVector();
        let hierarchy = new cv.Mat();
        cv.findContours(mask, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);

        let maxArea = 0;
        let boundingBox = null;

        // 4. Cari area gelap terbesar di dalam kotak sensor
        for (let i = 0; i < contours.size(); ++i) {
            let cnt = contours.get(i);
            let area = cv.contourArea(cnt);
            if (area > maxArea && area > 1000) { 
                maxArea = area;
                boundingBox = cv.boundingRect(cnt);
            }
            cnt.delete();
        }

        let level = 0;
        if (boundingBox) {
            // 5. Hitung ketinggian air (benda gelap) dari bawah layar
            let waterHeight = video.height - boundingBox.y;
            level = Math.round((waterHeight / video.height) * 100);
            
            if (level < 0) level = 0;
            if (level > 100) level = 100;
            
            // 6. Gambar Garis Merah melintang di SELURUH layar
            let pt1 = new cv.Point(0, boundingBox.y);
            let pt2 = new cv.Point(video.width, boundingBox.y);
            cv.line(src, pt1, pt2, [255, 0, 0, 255], 3); // Merah tebal
        }

        // 7. Gambar panduan KOTAK SENSOR warna Kuning Tipis di tengah layar
        let p1 = new cv.Point(sensorX, 0);
        let p2 = new cv.Point(sensorX + sensorWidth, video.height);
        cv.rectangle(src, p1, p2, [0, 255, 255, 255], 2);

        cv.imshow('canvas-output', src);
        updateMonitoringUI(level);
        
        // Hanya log ke DB jika ada level deteksi (>0)
        if (level > 0) addLogToTable(level);

        // Bersihkan memori OpenCV sementara
        roiMat.delete(); contours.delete(); hierarchy.delete();
        requestAnimationFrame(processVideo);

    } catch (err) {
        console.error("Error pada proses video: ", err);
        requestAnimationFrame(processVideo);
    }
}

// Inisialisasi Kamera
btnStart.addEventListener('click', async () => {
    if (streaming) return;
    
    btnStart.innerText = "MENGAKSES KAMERA...";
    btnStart.disabled = true;

    try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        video.srcObject = stream;
        
        video.addEventListener('loadeddata', () => {
            video.width = video.videoWidth;
            video.height = video.videoHeight;
            canvasOutput.width = video.videoWidth;
            canvasOutput.height = video.videoHeight;
            
            // Inisialisasi Matriks
            src = new cv.Mat(video.height, video.width, cv.CV_8UC4);
            gray = new cv.Mat();
            mask = new cv.Mat();
            cap = new cv.VideoCapture(video);
            
            placeholder.style.display = 'none';
            btnStart.innerText = "SISTEM AKTIF";
            streaming = true;
            
            processVideo();
        });
    } catch (err) {
        alert("Gagal mengakses kamera!");
        console.error(err);
    }
});