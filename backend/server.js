const express = require('express');
const { SerialPort } = require('serialport');            // <-- destructure SerialPort
const { ReadlineParser } = require('@serialport/parser-readline');  // <-- use ReadlineParser
const cors = require('cors');

const app = express();

app.use(cors({
  origin: 'http://localhost:5173'
}));

let latestData = {};
let lastRawLine = null;

const portName = 'COM5';
const baudRate = 9600;

let port;
let parser;

function openPort() {
  port = new SerialPort({
    path: portName,
    baudRate,
    autoOpen: false,
  });

  port.open((err) => {
    if (err) {
      console.error('Error opening port:', err.message);
      setTimeout(openPort, 5000);
      return;
    }
    console.log('Serial port opened:', portName);

    parser = port.pipe(new ReadlineParser({ delimiter: '\n' }));

    parser.on('data', (line) => {
      line = line.trim();
      if (line === lastRawLine) {
        return;
      }
      lastRawLine = line;

      let newData;
      try {
        newData = JSON.parse(line);
      } catch (err) {
        console.warn('Failed to parse JSON:', line);
        return;
      }

      const sensorData = {
        Temperature: newData.Temperature,
        Humidity: newData.Humidity,
        Nitrogen: newData.Nitrogen,
        Phosphorus: newData.Phosphorus,
        Potassium: newData.Potassium,
        pH: newData.pH,
        RainAnalog: newData.RainAnalog,
      };

      const hasChanged = Object.keys(sensorData).some(
        key => latestData[key] !== sensorData[key]
      );

      if (hasChanged) {
        latestData = sensorData;
        console.log('New sensor data:', latestData);
      }
    });
  });

  port.on('error', (err) => {
    console.error('Serial port error:', err.message);
  });

  port.on('close', () => {
    console.warn('Serial port closed. Reopening...');
    setTimeout(openPort, 5000);
  });
}

openPort();

app.get('/get-sensor', (req, res) => {
  if (Object.keys(latestData).length) {
    res.json(latestData);
  } else {
    res.json({ status: 'No data yet' });
  }
});

app.get('/check', (req, res) => {
  res.json({ success: true, message: latestData });
})


app.listen(3000, () => console.log('Server running on port 3000'));
