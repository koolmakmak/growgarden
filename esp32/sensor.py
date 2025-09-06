from flask import Flask, jsonify
import serial
import threading
import time
from flask_cors import CORS

app = Flask(__name__)
CORS(app, origins=["http://localhost:5173"])

PORT = 'COM5'
BAUD = 9600

ser = None
try:
    ser = serial.Serial(PORT, BAUD, timeout=1)
    print(f"✅ Connected to serial port {PORT}")
except Exception as e:
    print(f"⚠ Could not open serial port {PORT}: {e}")

latest_data = {
    "Temperature": 0,
    "Humidity": 0,
    "Nitrogen": 0,
    "Phosphorus": 0,
    "Potassium": 0,
    "pH": 0,
    "RainAnalog": 0,
}
last_update = 0
lock = threading.Lock()

def parse_sensor(line):
    try:
        parts = [v.strip() for v in line.split(',')]
        if len(parts) != 7:
            return None
        temp, hum, N, P, K, ph, rain = parts
        return {
            "Temperature": float(temp),
            "Humidity": float(hum),
            "Nitrogen": float(N),
            "Phosphorus": float(P),
            "Potassium": float(K),
            "pH": float(ph),
            "RainAnalog": float(rain)
        }
    except:
        return None

def read_from_serial():
    global latest_data, last_update
    if not ser:
        return
    while True:
        try:
            line = ser.readline().decode(errors='ignore').strip()
            if line:
                parsed = parse_sensor(line)
                if parsed:
                    with lock:
                        latest_data = parsed
                        last_update = time.time()
        except Exception as e:
            print("Serial read error:", e)
            time.sleep(1)

@app.route('/get-sensor')
def get_sensor():
    print("GET /get-sensor")
    with lock:
        age = time.time() - last_update if last_update else None
        is_stale = age is None or age > 10
        data_to_send = latest_data.copy()
        data_to_send.update({
            "last_update_seconds": round(age, 1) if age else None,
            "is_stale": is_stale
        })
        return jsonify(data_to_send) 

if __name__ == '__main__':
    if ser:
        threading.Thread(target=read_from_serial, daemon=True).start()
    app.run(port=3000, debug=False)
