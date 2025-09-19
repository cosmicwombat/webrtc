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
    const statusDisplay = document.getElementById('status-display');

    let ua;
    let session;
    let isMuted = false;

    // Log function to display messages in the text area
    function log(message) {
        logTextArea.value += message + '\n';
        logTextArea.scrollTop = logTextArea.scrollHeight;
    }

    // Update status display
    function updateStatus(text) {
        statusDisplay.textContent = text;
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

        if (!isConnected) {
            updateStatus('Disconnected');
        }
    }

    // Connect to the WebSocket server
    connectButton.addEventListener('click', () => {
        updateStatus('Connecting...');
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
            updateStatus('Registering...');
        });

        ua.on('disconnected', () => {
            log('Disconnected from WebSocket server');
            ua = null;
            updateUI();
            updateStatus('Disconnected');
        });

        ua.on('registered', () => {
            log('Registered successfully');
            updateStatus('Registered');
            updateUI();
        });

        ua.on('unregistered', () => {
            log('Unregistered');
            ua = null;
            updateUI();
            updateStatus('Disconnected');
        });

        ua.on('registrationFailed', (e) => {
            log(`Registration failed: ${e.cause}`);
            ua = null;
            updateUI();
            updateStatus(`Registration Failed`);
        });

        ua.on('newRTCSession', (e) => {
            session = e.session;
            log(`Incoming call from ${session.remote_identity.uri}`);
            updateStatus(`Incoming Call from ${session.remote_identity.uri.user}`);

            // Answer incoming call automatically for now
            // In a real app, you'd want to prompt the user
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
            eventHandlers: {},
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

        const muteIcon = muteButton.querySelector('i');
        if (isMuted) { // currently muted, action is to unmute
            session.unmute({ audio: true });
            isMuted = false;
            muteIcon.className = 'fas fa-microphone'; // now unmuted, icon shows current state (no slash)
            log('Call unmuted');
            updateStatus('Connected');
        } else { // currently unmuted, action is to mute
            session.mute({ audio: true });
            isMuted = true;
            muteIcon.className = 'fas fa-microphone-slash'; // now muted, icon shows current state (slash)
            log('Call muted');
            updateStatus('Muted');
        }
    });

    // Common event handlers for both incoming and outgoing sessions
    function setupSessionEventHandlers() {
        session.on('peerconnection', (e) => {
            e.peerconnection.onaddstream = (event) => {
                log('Remote stream added');
                remoteAudio.srcObject = event.stream;
            };
        });

        session.on('progress', () => {
            log('Call is in progress');
            updateStatus('Ringing...');
        });

        session.on('confirmed', () => {
            log('Call confirmed');
            updateStatus('Connected');
        });

        session.on('ended', () => {
            log('Session ended');
            session = null;
            updateUI();
            updateStatus('Call Ended');
            setTimeout(() => updateStatus('Registered'), 2000); // Revert to registered status
        });

        session.on('failed', (e) => {
            log(`Session failed: ${e.cause}`);
            session = null;
            updateUI();
            updateStatus(`Call Failed`);
            setTimeout(() => updateStatus('Registered'), 2000);
        });

        updateUI();
    }

    updateUI();
});
