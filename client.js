document.addEventListener('DOMContentLoaded', () => {
    // Get UI elements
    const sipUriInput = document.getElementById('sip-uri');
    const sipPasswordInput = document.getElementById('sip-password');
    const wsServerInput = document.getElementById('ws-server');
    const connectButton = document.getElementById('connect');
    const disconnectButton = document.getElementById('disconnect');
    const callUriInput = document.getElementById('call-uri');
    const callButton = document.getElementById('call');
    const hangupButton = document.getElementById('hangup');
    const muteButton = document.getElementById('mute');
    const logTextArea = document.getElementById('log');
    const remoteAudio = document.getElementById('remote-audio');
    const localAudio = document.getElementById('local-audio');

    let ua;
    let session;
    let isMuted = false;

    // Log function to display messages in the text area
    function log(message) {
        logTextArea.value += message + '\n';
        logTextArea.scrollTop = logTextArea.scrollHeight;
    }

    // Update UI state based on connection and call status
    function updateUI() {
        const isConnected = ua && ua.isRegistered();
        const isInCall = session && (session.isEstablished() || session.isInProgress());

        connectButton.disabled = isConnected;
        disconnectButton.disabled = !isConnected;
        callButton.disabled = !isConnected || isInCall;
        hangupButton.disabled = !isInCall;
        muteButton.disabled = !isInCall;

        sipUriInput.disabled = isConnected;
        sipPasswordInput.disabled = isConnected;
        wsServerInput.disabled = isConnected;
    }

    // Connect to the WebSocket server
    connectButton.addEventListener('click', () => {
        const socket = new JsSIP.WebSocketInterface(wsServerInput.value);
        const configuration = {
            sockets: [socket],
            uri: sipUriInput.value,
            password: sipPasswordInput.value,
            register: true
        };

        ua = new JsSIP.UA(configuration);

        // Event handlers for UA
        ua.on('connected', () => {
            log('Connected to WebSocket server');
            updateUI();
        });

        ua.on('disconnected', () => {
            log('Disconnected from WebSocket server');
            ua = null;
            updateUI();
        });

        ua.on('registered', () => {
            log('Registered successfully');
            updateUI();
        });

        ua.on('unregistered', () => {
            log('Unregistered');
            ua = null;
            updateUI();
        });

        ua.on('registrationFailed', (e) => {
            log(`Registration failed: ${e.cause}`);
            ua = null;
            updateUI();
        });

        ua.on('newRTCSession', (e) => {
            session = e.session;
            log(`Incoming call from ${session.remote_identity.uri}`);

            // Answer incoming call automatically
            session.answer({
                mediaConstraints: { audio: true, video: false }
            });

            setupSessionEventHandlers();
        });

        ua.start();
    });

    // Disconnect from the WebSocket server
    disconnectButton.addEventListener('click', () => {
        if (ua) {
            ua.stop();
        }
    });

    // Make a call
    callButton.addEventListener('click', () => {
        const options = {
            eventHandlers: {
                progress: (e) => log('Call is in progress'),
                failed: (e) => {
                    log(`Call failed: ${e.cause}`);
                    session = null;
                    updateUI();
                },
                ended: (e) => {
                    log(`Call ended: ${e.cause}`);
                    session = null;
                    updateUI();
                },
                confirmed: (e) => log('Call confirmed')
            },
            mediaConstraints: { audio: true, video: false }
        };

        session = ua.call(callUriInput.value, options);
        setupSessionEventHandlers();
    });

    // Hang up the call
    hangupButton.addEventListener('click', () => {
        if (session) {
            session.terminate();
        }
    });

    // Mute/unmute the call
    muteButton.addEventListener('click', () => {
        if (!session) return;

        if (isMuted) {
            session.unmute({ audio: true });
            isMuted = false;
            muteButton.textContent = 'Mute';
            log('Call unmuted');
        } else {
            session.mute({ audio: true });
            isMuted = true;
            muteButton.textContent = 'Unmute';
            log('Call muted');
        }
    });

    // Common event handlers for both incoming and outgoing sessions
    function setupSessionEventHandlers() {
        session.on('peerconnection', (e) => {
            e.peerconnection.onaddstream = (event) => {
                log('Remote stream added');
                remoteAudio.srcObject = event.stream;
            };
            e.peerconnection.onremovestream = () => {
                log('Remote stream removed');
                remoteAudio.srcObject = null;
            };
        });

        session.on('ended', () => {
            log('Session ended');
            session = null;
            updateUI();
        });

        session.on('failed', (e) => {
            log(`Session failed: ${e.cause}`);
            session = null;
            updateUI();
        });
    }

    updateUI();
});
