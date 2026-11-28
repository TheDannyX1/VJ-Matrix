// Sendet Art-Net-Pakete per UDP. Format der Daten: mehrere Pakete, je [2 Byte Länge][Paket].
const dgram = require('dgram');
function createArtnetSender() {
  const udp = dgram.createSocket('udp4');
  udp.on('error', e => console.log('UDP-Fehler:', e.message));
  udp.bind(() => { try { udp.setBroadcast(true); } catch (e) {} });
  return {
    send(ip, port, data) {
      const b = Buffer.from(data);
      let p = 0;
      while (p + 2 <= b.length) {
        const L = b.readUInt16BE(p); p += 2;
        if (p + L > b.length) break;
        udp.send(b.subarray(p, p + L), port || 6454, ip);
        p += L;
      }
    },
    close() { try { udp.close(); } catch (e) {} }
  };
}
module.exports = { createArtnetSender };
