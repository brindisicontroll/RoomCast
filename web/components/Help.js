'use client';
import { useState } from 'react';

// Albero di domande per «non trovo il server», dalle guide in docs/.
const L = {
  it: {
    title: 'Non trovo il server', intro: 'Rispondi a poche domande: ti porto al punto giusto.', back: 'Indietro', restart: 'Ricomincia', more: 'Guida completa ai problemi', docs: '/docs/problemi', yes: 'Sì', no: 'No', solved: 'Se non basta, chiedi su Discord senza incollare password o indirizzi personali.',
    nodes: {
      start: ['Il dispositivo e il server sono sulla stessa rete? Non vale la rete ospiti.', 'subnet', 'samenet'],
      subnet: ['I due indirizzi iniziano allo stesso modo? Per esempio tutti 192.168.1.x.', 'vpn', 'subnetfix'],
      vpn: ['Sul dispositivo è attiva una VPN?', 'vpnfix', 'page'],
      page: ['Aprendo nel browser http://<indirizzo-del-server>:8780 compare la pagina di RoomCast?', 'manual', 'service'],
    },
    answers: {
      samenet: ['Collega tutto allo stesso router', 'Telefono, PC, stanze e server devono stare sulla stessa rete, via Wi-Fi o cavo. La rete ospiti e certi ripetitori la separano.'],
      subnetfix: ['Sono su due reti diverse', '192.168.1.x non trova 192.168.2.x. Di solito c’è un secondo router o un ripetitore: collega il dispositivo alla rete del server.'],
      vpnfix: ['Spegni la VPN e riprova', 'La ricerca automatica guarda solo le reti locali.'],
      manual: ['Il server risponde: inserisci l’indirizzo a mano', 'Nell’app scegli «Inserisci l’indirizzo a mano». Se la ricerca continua a non trovarlo, controlla che il firewall lasci aperte le porte 8780, 1704 e 1705 nella rete di casa.'],
      service: ['Il server non risponde', 'Controlla che sia acceso, poi sul server esegui: systemctl status roomcast. Se è fermo, avvialo con: sudo systemctl restart roomcast.'],
    },
  },
  en: {
    title: 'Server not found', intro: 'Answer a few questions and get to the right fix.', back: 'Back', restart: 'Start over', more: 'Full troubleshooting guide', docs: '/en/docs/troubleshooting', yes: 'Yes', no: 'No', solved: 'If that is not enough, ask on Discord without pasting passwords or personal addresses.',
    nodes: {
      start: ['Are the device and the server on the same network? A guest network does not count.', 'subnet', 'samenet'],
      subnet: ['Do both addresses start the same way? For example all 192.168.1.x.', 'vpn', 'subnetfix'],
      vpn: ['Is a VPN active on the device?', 'vpnfix', 'page'],
      page: ['Does http://<server-address>:8780 open the RoomCast page in your browser?', 'manual', 'service'],
    },
    answers: {
      samenet: ['Connect everything to the same router', 'Phone, PC, rooms and server must be on the same network, over Wi-Fi or cable. Guest networks and some repeaters split it.'],
      subnetfix: ['They are on two different networks', '192.168.1.x does not find 192.168.2.x. There is usually a second router or a repeater: connect the device to the server’s network.'],
      vpnfix: ['Turn the VPN off and try again', 'Automatic search only looks at local networks.'],
      manual: ['The server answers: type the address by hand', 'In the app choose to enter the address manually. If search still misses it, make sure the firewall leaves ports 8780, 1704 and 1705 open on the home network.'],
      service: ['The server is not answering', 'Check that it is switched on, then on the server run: systemctl status roomcast. If it is stopped, start it with: sudo systemctl restart roomcast.'],
    },
  },
};

export default function Help({ lang }) {
  const t = L[lang];
  const [path, setPath] = useState(['start']);
  const id = path.at(-1);
  const node = t.nodes[id], answer = t.answers[id];
  const go = next => setPath(p => [...p, next]);
  return (
    <main className="wrap text">
      <h1 className="page">{t.title}</h1>
      <p className="mu">{t.intro}</p>
      <div className="tree" aria-live="polite">
        {node ? (
          <>
            <p className="ask">{node[0]}</p>
            <div className="btns">
              <button type="button" className="btn" onClick={() => go(node[1])}>{t.yes}</button>
              <button type="button" className="btn" onClick={() => go(node[2])}>{t.no}</button>
            </div>
          </>
        ) : (
          <>
            <p className="ask">{answer[0]}</p>
            <p>{answer[1]}</p>
            <p className="mu small">{t.solved}</p>
          </>
        )}
        {path.length > 1 && (
          <p className="small">
            <button type="button" className="cookie-again" onClick={() => setPath(p => p.slice(0, -1))}>{t.back}</button> ·{' '}
            <button type="button" className="cookie-again" onClick={() => setPath(['start'])}>{t.restart}</button>
          </p>
        )}
      </div>
      <p><a href={t.docs}>{t.more}</a></p>
    </main>
  );
}
