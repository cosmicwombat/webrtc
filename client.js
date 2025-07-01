const localAudio = document.getElementById('localAudio');
const remoteAudio = document.getElementById('remoteAudio');
const callButton = document.getElementById('callButton');
const hangupButton = document.getElementById('hangupButton');
const phoneNumberInput = document.getElementById('phoneNumber');
const statusDiv = document.getElementById('status');

let localStream;
let pc; // RTCPeerConnection
let signalingChannel; // Placeholder for WebSocket or similar

// Configure ICE servers (replace with Bandwidth's if provided, or your own TURN server)
const iceConfiguration = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        // {
        //   urls: 'turn:YOUR_TURN_SERVER_ADDRESS',
        //   username: 'YOUR_TURN_USERNAME',
        //   credential: 'YOUR_TURN_PASSWORD'
        // }
    ]
};

// 1. Get User Media
async function start() {
    statusDiv.textContent = 'Requesting microphone access...';
    try {
        localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        localAudio.srcObject = localStream;
        callButton.disabled = false;
        statusDiv.textContent = 'Microphone accessed. Ready to call.';
    } catch (e) {
        console.error('getUserMedia error:', e);
        statusDiv.textContent = 'Error accessing microphone: ' + e.message;
        alert('Could not access microphone. Please check permissions.');
    }
}

// 2. Create and Configure PeerConnection
function createPeerConnection() {
    pc = new RTCPeerConnection(iceConfiguration);

    // Event handler for ICE candidates
    pc.onicecandidate = event => {
        if (event.candidate) {
            console.log('Local ICE candidate:', event.candidate);
            // Send the candidate to the server, which forwards to Bandwidth/PSTN leg
            // In a real app, this would go over your signaling channel (e.g., WebSocket)
            // For this example, we might imagine an HTTP endpoint if not using WebSockets.
            fetch('/wrtc/send-ice-candidate', { // Replace with your actual endpoint
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ candidate: event.candidate, sessionId: pc.sessionId }) // Assuming you manage sessions
            }).catch(e => console.error("Error sending ICE candidate", e));
        }
    };

    // Event handler for remote media tracks
    pc.ontrack = event => {
        console.log('Remote track received:', event.track);
        if (remoteAudio.srcObject !== event.streams[0]) {
            remoteAudio.srcObject = event.streams[0];
            statusDiv.textContent = 'Remote audio connected.';
        }
    };

    // Add local stream tracks to the connection
    localStream.getTracks().forEach(track => pc.addTrack(track, localStream));

    // Monitor connection state
    pc.oniceconnectionstatechange = () => {
        console.log(`ICE Connection State: ${pc.iceConnectionState}`);
        statusDiv.textContent = `ICE State: ${pc.iceConnectionState}`;
        if (pc.iceConnectionState === 'connected') {
            statusDiv.textContent = 'Call connected!';
        }
        if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'closed') {
            // Handle potential call drop or failure
            if (pc.iceConnectionState === 'failed') {
                 statusDiv.textContent = 'Call failed. Check network or TURN server.';
            } else {
                 statusDiv.textContent = `Call ${pc.iceConnectionState}.`;
            }
            // Consider attempting ICE restart or cleaning up
        }
    };

    // Assign a temporary session ID for correlation if your server needs it for ICE candidates
    // A robust solution would use a server-generated session ID.
    pc.sessionId = 'session-' + Math.random().toString(36).substr(2, 9);
}

// 3. Call Button Logic
callButton.onclick = async () => {
    const phoneNumber = phoneNumberInput.value;
    if (!phoneNumber) {
        alert('Please enter a phone number.');
        return;
    }

    callButton.disabled = true;
    hangupButton.disabled = false;
    statusDiv.textContent = `Calling ${phoneNumber}...`;

    if (!pc) {
        createPeerConnection();
    }

    try {
        // Create SDP Offer
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        console.log('Local SDP offer created:', offer.sdp);

        // Send offer to server, get answer back
        statusDiv.textContent = 'Sending call request to server...';
        const response = await fetch('/wrtc/initiate-call', { // Replace with your server endpoint
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                sdpOffer: offer,
                toPhoneNumber: phoneNumber,
                sessionId: pc.sessionId // Send session ID
            })
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Server error: ${response.status} ${errorText}`);
        }

        const answerData = await response.json();
        if (answerData.sdpAnswer) {
            console.log('Received SDP answer from server:', answerData.sdpAnswer.sdp);
            await pc.setRemoteDescription(new RTCSessionDescription(answerData.sdpAnswer));
            statusDiv.textContent = 'Call in progress...';
            // If server sends ICE candidates immediately with the answer, process them:
            // if (answerData.iceCandidates && answerData.iceCandidates.length > 0) {
            //    answerData.iceCandidates.forEach(cand => pc.addIceCandidate(new RTCIceCandidate(cand)).catch(e => console.error("Error adding initial ICE candidate", e)));
            // }
        } else {
            throw new Error('Invalid response from server: Missing SDP answer.');
        }

    } catch (e) {
        console.error('Error during call setup:', e);
        statusDiv.textContent = `Error: ${e.message}`;
        hangup(); // Clean up
    }
};

// 4. Hangup Button Logic
hangupButton.onclick = () => {
    hangup();
    // Optionally, notify the server that the client initiated a hangup
    fetch('/wrtc/hangup', { // Replace with your server endpoint
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: pc ? pc.sessionId : null })
    }).catch(e => console.error("Error notifying server of hangup", e));
};

function hangup() {
    statusDiv.textContent = 'Hanging up...';
    if (pc) {
        pc.close();
        pc = null;
    }
    // Stop local media tracks (optional, if you want to release microphone)
    // if (localStream) {
    //     localStream.getTracks().forEach(track => track.stop());
    //     localStream = null;
    //     localAudio.srcObject = null;
    // }
    remoteAudio.srcObject = null; // Clear remote audio
    callButton.disabled = false;
    hangupButton.disabled = true;
    statusDiv.textContent = 'Call ended.';
    // Re-run start to re-acquire mic if it was stopped and allow new calls.
    // Consider the user experience for this (e.g., explicitly clicking a "ready" button).
    // start();
}

// **Important Considerations Not Fully Implemented in this Basic Example:**
// - Robust WebSocket Signaling: For production, use WebSockets instead of HTTP for signaling ICE candidates
//   and handling server-initiated messages (like incoming calls or ICE candidates from Bandwidth).
// - Incoming Calls: Logic to handle an incoming call notification from the server and initiate
//   the WebRTC session as the callee.
// - Server-Side ICE Candidate Handling: The server needs to be able to receive ICE candidates from Bandwidth
//   (if Bandwidth's media server generates them) and forward them to the appropriate client via WebSocket.
// - Error Handling: More granular error handling and user feedback.
// - UI/UX: A more polished user interface.
// - Session Management: More robust session management on both client and server.

// Initialize
window.onload = () => {
    callButton.disabled = true; // Disabled until media is acquired
    statusDiv.textContent = 'Initializing - waiting for microphone access...';
    start();
};
