interface SignalEntry {
  id: string;
  sdp: string;
}

interface SignalState {
  offer: SignalEntry | null;
  answer: SignalEntry | null;
  consent?: {
    patient: boolean;
    doctor: boolean;
  };
}

export interface PeerCallOptions {
  roomId: string;
  role: 'patient' | 'doctor';
  localStream: MediaStream;
  onRemoteStream: (stream: MediaStream) => void;
  onConsentState: (consent: { patient: boolean; doctor: boolean }) => void;
  onStatus: (status: string) => void;
}

export interface PeerCallHandle {
  stop: () => void;
  replaceVideoTrack: (track: MediaStreamTrack) => Promise<void>;
}

const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

function waitForIceGathering(pc: RTCPeerConnection) {
  return new Promise<void>((resolve) => {
    if (pc.iceGatheringState === 'complete') {
      resolve();
      return;
    }

    const finish = () => {
      window.clearTimeout(timeout);
      pc.removeEventListener('icegatheringstatechange', onStateChange);
      resolve();
    };
    const onStateChange = () => {
      if (pc.iceGatheringState === 'complete') finish();
    };
    const timeout = window.setTimeout(finish, 8000);
    pc.addEventListener('icegatheringstatechange', onStateChange);
  });
}

export function startPeerCall(options: PeerCallOptions) {
  const {
    roomId,
    role,
    localStream,
    onRemoteStream,
    onConsentState,
    onStatus,
  } = options;
  const url = `/api/signal/${encodeURIComponent(roomId)}`;
  let pc: RTCPeerConnection | null = null;
  let videoSender: RTCRtpSender | null = null;
  let activeLocalStream = localStream;
  let offerId = '';
  let stopped = false;
  let busy = false;

  const newConnection = () => {
    pc?.close();
    const next = new RTCPeerConnection(ICE);
    videoSender = null;
    activeLocalStream.getTracks().forEach((track) => {
      const sender = next.addTrack(track, activeLocalStream);
      if (track.kind === 'video') videoSender = sender;
    });
    next.ontrack = (event) => {
      const remote = event.streams[0];
      if (remote) onRemoteStream(remote);
    };
    next.onconnectionstatechange = () => {
      if (next.connectionState === 'connected') onStatus('Connected');
      if (next.connectionState === 'disconnected') onStatus('Reconnecting...');
      if (next.connectionState === 'failed') {
        onStatus('Connection lost. Trying again...');
        if (role === 'patient') offerId = '';
      }
    };
    pc = next;
    return next;
  };

  const send = async (kind: 'offer' | 'answer', id: string, sdp: string) => {
    const response = await fetch(`${url}/${kind}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, sdp }),
    });
    if (!response.ok) throw new Error('Could not reach the call server.');
  };

  const step = async () => {
    if (busy || stopped) return;
    busy = true;
    try {
      const response = await fetch(url);
      if (!response.ok) {
        onStatus('This call is no longer open.');
        return;
      }
      const room: SignalState = await response.json();
      if (stopped) return;
      onConsentState(room.consent || { patient: false, doctor: false });

      if (role === 'patient') {
        if (!offerId || room.offer?.id !== offerId) {
          const next = newConnection();
          await next.setLocalDescription(await next.createOffer());
          await waitForIceGathering(next);
          if (stopped) return;
          const id = crypto.randomUUID();
          await send('offer', id, next.localDescription?.sdp || '');
          offerId = id;
          onStatus('Waiting for the doctor...');
        } else if (
          room.answer?.id === offerId &&
          pc?.signalingState === 'have-local-offer'
        ) {
          await pc.setRemoteDescription({ type: 'answer', sdp: room.answer.sdp });
          onStatus('Connecting...');
        }
      } else if (room.offer && room.offer.id !== offerId) {
        const next = newConnection();
        await next.setRemoteDescription({ type: 'offer', sdp: room.offer.sdp });
        await next.setLocalDescription(await next.createAnswer());
        await waitForIceGathering(next);
        if (stopped) return;
        await send('answer', room.offer.id, next.localDescription?.sdp || '');
        offerId = room.offer.id;
        onStatus('Connecting...');
      }
    } catch (error) {
      console.error(error);
      if (role === 'patient') offerId = '';
      onStatus('Connection problem. Trying again...');
    } finally {
      busy = false;
    }
  };

  onStatus(role === 'patient' ? 'Starting...' : 'Waiting for the patient...');
  void step();
  const timer = window.setInterval(() => void step(), 1500);

  return {
    async replaceVideoTrack(track: MediaStreamTrack) {
      if (videoSender) await videoSender.replaceTrack(track);
      activeLocalStream.getVideoTracks().forEach((current) => {
        activeLocalStream.removeTrack(current);
        current.stop();
      });
      activeLocalStream.addTrack(track);
    },
    stop() {
      stopped = true;
      window.clearInterval(timer);
      pc?.close();
    },
  };
}
