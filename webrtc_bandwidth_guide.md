# WebRTC Prototype Guide with Bandwidth Voice Channels

## Introduction

This guide provides a comprehensive walkthrough for creating a WebRTC prototype that integrates with Bandwidth's voice channels. WebRTC (Web Real-Time Communication) is an open-source project that enables real-time communication of audio, video, and data in web browsers and mobile applications. By leveraging Bandwidth's robust voice API, you can build powerful communication applications with rich features.

This guide will cover:

*   Setting up your Bandwidth account and environment.
*   Server-side logic for managing voice sessions and generating client tokens.
*   Client-side WebRTC implementation for handling audio and video streams.
*   Integrating WebRTC with Bandwidth's voice channels.
*   Debugging techniques and tools for troubleshooting your WebRTC application.
*   An example WebRTC client to get you started.

**Note:** Due to temporary difficulties accessing live Bandwidth API documentation during the creation of this guide, some Bandwidth-specific examples might be based on general API knowledge and may require cross-referencing with the official Bandwidth documentation once available.

## Setting up Your Bandwidth Account and Environment

Before you can start building your WebRTC application, you need to set up your Bandwidth account and configure your development environment.

1.  **Create a Bandwidth Account:**
    *   If you don't already have one, sign up for a Bandwidth developer account on the [Bandwidth website](https://www.bandwidth.com/).
    *   Once your account is created, you'll get access to the Bandwidth Dashboard, where you can manage your applications, phone numbers, and API credentials.

2.  **API Credentials:**
    *   Locate your API credentials (API Key and API Secret, or equivalent like Account ID, Username, Password depending on the authentication method) in the Bandwidth Dashboard. These will be used to authenticate your server-side requests to the Bandwidth API.
    *   **Important:** Keep your API credentials secure and never expose them in client-side code.

3.  **Install Bandwidth SDKs (Recommended):**
    *   Bandwidth provides SDKs for various programming languages (e.g., Node.js, Python, Java, C#, Ruby, PHP). Using an SDK can simplify your interaction with the Bandwidth API.
    *   Choose the SDK that matches your server-side application's language and follow the installation instructions in the Bandwidth documentation. For example, for Node.js:
        ```bash
        npm install @bandwidth/voice
        ```
    *   Or for Python:
        ```bash
        pip install bandwidth-sdk
        ```

4.  **Set up a Callback URL Server:**
    *   Many Bandwidth API interactions (like incoming calls or call status updates) work via webhooks. You'll need a publicly accessible server to receive these HTTP callbacks.
    *   During development, you can use tools like [ngrok](https://ngrok.com/) to expose your local development server to the internet.
    *   Example ngrok usage: `ngrok http 3000` (if your local server runs on port 3000). Ngrok will provide you with a public URL (e.g., `https://randomstring.ngrok.io`) that you can use as your callback URL in Bandwidth application settings.

5.  **Create a Bandwidth Application:**
    *   In the Bandwidth Dashboard, create a new voice application.
    *   Configure the application with your callback URLs for events like incoming calls, answer events, disconnect events, etc. The specific event callbacks you need will depend on your application's logic.
    *   This application will be associated with a phone number that users can call, or that can initiate outbound calls.

6.  **Provision a Phone Number:**
    *   Purchase or provision a phone number from Bandwidth and associate it with the application you created. This number will be used to route calls to/from your WebRTC application.

By following these steps, your Bandwidth account and development environment will be ready for building your WebRTC application.

## Server-Side Setup

Your server-side application will be responsible for:

*   Authenticating with the Bandwidth API.
*   Handling requests from your WebRTC client.
*   Managing WebRTC sessions.
*   Potentially generating client tokens for WebRTC.
*   Interacting with the Bandwidth Voice API to make and receive calls, and bridge them with WebRTC participants.

Here's a general outline of what your server-side application needs to do:

1.  **API Client Initialization:**
    *   Initialize your Bandwidth API client using your credentials.
    *   (Example using a hypothetical Node.js SDK)
        ```javascript
        const Bandwidth = require('@bandwidth/voice'); // Or appropriate SDK
        const client = new Bandwidth.Client({
            voiceApplicationId: 'YOUR_VOICE_APPLICATION_ID', // From Bandwidth Dashboard
            accountId: 'YOUR_ACCOUNT_ID',                 // From Bandwidth Dashboard
            userName: 'YOUR_API_USERNAME',                // Your API User/Key
            password: 'YOUR_API_PASSWORD'                 // Your API Password/Secret
        });
        ```

2.  **Endpoint for WebRTC Client:**
    *   Create an HTTP endpoint (e.g., `/wrtc/token` or `/wrtc/initiate-session`) that your WebRTC client can call to initiate a session or retrieve necessary configuration.
    *   This endpoint might be responsible for:
        *   Authenticating the client (if you have user accounts).
        *   Preparing the call with Bandwidth.
        *   Returning necessary information to the client, such as:
            *   A session ID.
            *   ICE server configuration (STUN/TURN servers). Bandwidth might provide these, or you might need to use your own.
            *   A token for the WebRTC client to connect to a media server or Bandwidth's WebRTC infrastructure (if applicable).

3.  **Handling Bandwidth Callbacks:**
    *   Implement HTTP endpoints to receive callbacks from Bandwidth (e.g., `/callbacks/incomingCall`, `/callbacks/answer`, `/callbacks/hangup`).
    *   **Incoming Call Scenario:**
        *   When Bandwidth receives a call to your provisioned number, it will send a request to your incoming call callback URL.
        *   Your server can then decide how to handle this call. For a WebRTC integration, you might:
            *   Notify your WebRTC client(s) about the incoming call.
            *   Use Bandwidth's API to create a conference or bridge the PSTN call with a WebRTC session.
            *   Return BXML (Bandwidth XML) to control the call flow, potentially using verbs like `<Bridge>` or `<Transfer>` to connect to a WebRTC participant or a conference where a WebRTC participant can join.
    *   **Outbound Call Scenario (WebRTC to PSTN):**
        *   Your WebRTC client signals your server to initiate an outbound call.
        *   Your server uses the Bandwidth API to create a call to the PSTN number.
        *   Once the call is answered, your server bridges this PSTN leg with the WebRTC session.

4.  **WebRTC Session Management:**
    *   Your server needs to manage the state of WebRTC sessions. This could involve:
        *   Keeping track of active WebRTC participants.
        *   Associating WebRTC participants with Bandwidth call legs.
        *   Handling signaling between WebRTC clients (e.g., SDP offer/answer exchange, ICE candidates) if you are not using a direct-to-Bandwidth WebRTC solution. If Bandwidth provides a direct WebRTC endpoint, they might handle much of the signaling.

5.  **Bridging PSTN Calls and WebRTC Sessions:**
    *   The core of the integration is connecting the traditional phone network (PSTN) with your WebRTC users.
    *   This is typically done using Bandwidth API features like:
        *   **Conferences:** Create a conference, have the PSTN call join the conference, and have the WebRTC user join the same conference. Bandwidth's media servers handle the mixing of audio.
        *   **Bridge Verb:** Use BXML's `<Bridge>` verb to connect two call legs (one PSTN, one potentially representing the WebRTC connection or another call leg that will be connected to WebRTC).
        *   **Participant Management:** If Bandwidth offers specific APIs for WebRTC participants, you'd use those to add/remove WebRTC users to/from calls or conferences.

**Example (Conceptual - Node.js/Express for an outbound call):**

```javascript
const express = require('express');
const app = express();
// Assume Bandwidth client is initialized as 'client'

app.use(express.json());

// Endpoint for WebRTC client to initiate a call to a PSTN number
app.post('/initiate-call', async (req, res) => {
    const { webrtcSessionId, toPhoneNumber } = req.body;

    try {
        // 1. Tell Bandwidth to create a call to the PSTN number
        const call = await client.Call.create({
            from: 'YOUR_BANDWIDTH_NUMBER',
            to: toPhoneNumber,
            answerUrl: 'YOUR_SERVER_URL/callbacks/outboundCallAnswered',
            // Include webrtcSessionId or other identifiers in a tag or custom header
            // so you can associate this call leg later.
            tag: `wrtcSession:${webrtcSessionId}`
        });

        // 2. Store callId and associate with webrtcSessionId
        // (Implementation depends on your session management)
        console.log(`Call initiated with ID: ${call.callId}`);

        // 3. The WebRTC client side will separately handle its connection.
        //    This server endpoint's job is primarily to launch the PSTN leg.
        //    The actual bridging might happen in the /callbacks/outboundCallAnswered
        //    or via direct WebRTC participant APIs if Bandwidth offers them.

        res.json({ success: true, callId: call.callId });
    } catch (error) {
        console.error('Error initiating call:', error);
        res.status(500).json({ success: false, error: 'Failed to initiate call' });
    }
});

// Callback when the outbound PSTN call is answered
app.post('/callbacks/outboundCallAnswered', (req, res) => {
    const { callId, eventType, tag } = req.body; // Assuming BXML or JSON payload

    if (eventType === 'answer') {
        console.log(`Call ${callId} answered. Tag: ${tag}`);
        // Now, you need to bridge this PSTN call with the WebRTC session
        // identified by the tag (e.g., webrtcSessionId).
        // This might involve:
        //  - Adding this call leg to a conference the WebRTC user is in.
        //  - Using an API to directly bridge to a WebRTC participant.
        //  - Returning BXML to <Transfer> or <Bridge> to the WebRTC side.

        // Example BXML to play some audio and then potentially bridge
        const bxml = `
            <Response>
                <SpeakSentence voice="eva">Your call is now being connected.</SpeakSentence>
                <!-- Add <Bridge> or <Conference> BXML here based on your WebRTC setup -->
            </Response>
        `;
        res.type('application/xml').send(bxml);
    } else {
        // Handle other events like hangup
        res.sendStatus(200);
    }
});

// Start the server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server listening on port ${PORT}`));
```

This server-side setup is crucial for a functional WebRTC application that integrates with the PSTN via Bandwidth. The exact implementation details will vary based on the specific Bandwidth API features you leverage for WebRTC.

## Client-Side WebRTC Implementation

The client-side (browser) part of your application will use WebRTC APIs to capture audio/video, establish a peer-to-peer connection (or a connection to a media server/Bandwidth's WebRTC endpoint), and handle the media stream.

Here are the key steps involved in client-side WebRTC:

1.  **HTML Structure:**
    *   You'll need basic HTML elements to host your video/audio and UI controls.
    ```html
    <!DOCTYPE html>
    <html>
    <head>
        <title>WebRTC Client</title>
        <link rel="stylesheet" href="style.css">
    </head>
    <body>
        <h1>WebRTC Prototype with Bandwidth</h1>
        <div>
            <!-- `playsinline` is important for auto-play behavior on mobile browsers -->
            <audio id="localAudio" controls muted playsinline></audio>
            <audio id="remoteAudio" controls playsinline></audio>
        </div>
        <div>
            <input type="text" id="phoneNumber" placeholder="Enter E.164 phone number">
            <button id="callButton">Call</button>
            <button id="hangupButton" disabled>Hang Up</button>
        </div>
        <script src="client.js"></script>
    </body>
    </html>
    ```

2.  **JavaScript (`client.js`):**

    *   **Accessing User Media (Microphone):**
        *   Use `navigator.mediaDevices.getUserMedia()` to request access to the user's microphone (and camera if doing video).
        ```javascript
        const localAudio = document.getElementById('localAudio');
        const remoteAudio = document.getElementById('remoteAudio');
        let localStream;
        let pc; // PeerConnection

        async function start() {
            try {
                localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
                localAudio.srcObject = localStream;
            } catch (e) {
                console.error('Error accessing media devices.', e);
                alert('Error accessing media devices. Please check permissions.');
            }
        }
        start(); // Call on page load
        ```

    *   **Creating `RTCPeerConnection`:**
        *   This is the core of WebRTC. It handles the connection, ICE candidate gathering, and SDP offer/answer exchange.
        *   You'll need to configure it with ICE servers. These could be public STUN servers, your own TURN server, or STUN/TURN servers provided by Bandwidth.
        ```javascript
        const iceServers = [
            { urls: 'stun:stun.l.google.com:19302' } // Example public STUN server
            // Add TURN server configuration if needed, especially for NAT traversal
            // {
            //   urls: 'turn:your-turn-server.com:3478',
            //   username: 'user',
            //   credential: 'password'
            // }
            // Bandwidth might provide specific ICE servers to use.
        ];

        function createPeerConnection() {
            pc = new RTCPeerConnection({ iceServers });

            pc.onicecandidate = event => {
                if (event.candidate) {
                    // Send the candidate to the remote peer (via your signaling server)
                    // or to Bandwidth if they handle signaling.
                    // For a Bandwidth-managed WebRTC session, this might involve
                    // sending it to a specific Bandwidth API endpoint or WebSocket.
                    console.log('New ICE candidate:', event.candidate);
                    // Example: sendMessageToServer({ type: 'candidate', candidate: event.candidate });
                }
            };

            pc.ontrack = event => {
                // When the remote peer adds a track, display it.
                if (event.streams && event.streams[0]) {
                    remoteAudio.srcObject = event.streams[0];
                } else {
                    // Fallback for older browsers
                    let inboundStream = new MediaStream();
                    inboundStream.addTrack(event.track);
                    remoteAudio.srcObject = inboundStream;
                }
            };

            // Add local stream tracks to the peer connection so they are sent to the remote peer.
            if (localStream) {
                localStream.getTracks().forEach(track => pc.addTrack(track, localStream));
            }
        }
        ```

    *   **Signaling (Offer/Answer and ICE Candidates):**
        *   WebRTC requires a signaling mechanism to exchange metadata before the peer-to-peer connection is established. This includes:
            *   **SDP (Session Description Protocol) Offer/Answer:** One peer creates an offer, sends it to the other via the signaling channel, and the other peer creates an answer and sends it back.
            *   **ICE (Interactive Connectivity Establishment) Candidates:** Network information (IP addresses, ports) that peers exchange to find the best path to connect.
        *   **How this integrates with Bandwidth:**
            *   **Scenario 1: Bandwidth provides a WebRTC endpoint/SDK:** Bandwidth might have its own JavaScript SDK or specific API calls that abstract away some of the manual SDP/ICE handling. You'd use their SDK to connect, and it would manage signaling with their backend.
            *   **Scenario 2: You bridge via your server:** Your client sends its SDP offer to your server. Your server then communicates with Bandwidth (e.g., to initiate a call and get an SDP from Bandwidth's media gateway, or to join a conference that provides an SDP). Your server then relays the necessary SDP back to the client. ICE candidates might also be relayed through your server or directly if Bandwidth's media gateway supports ICE with the client.
        *   **Example of creating an offer (client initiates):**
            ```javascript
            async function makeCall() {
                if (!pc) createPeerConnection();

                try {
                    const offer = await pc.createOffer();
                    await pc.setLocalDescription(offer);

                    // Send the offer to the other peer via your signaling server
                    // or to your server which then interacts with Bandwidth.
                    // Example:
                    // const response = await fetch('/wrtc/initiate-session', {
                    //     method: 'POST',
                    //     headers: { 'Content-Type': 'application/json' },
                    //     body: JSON.stringify({ sdpOffer: offer, target: document.getElementById('phoneNumber').value })
                    // });
                    // const sessionData = await response.json();
                    // if (sessionData.sdpAnswer) {
                    //     await pc.setRemoteDescription(new RTCSessionDescription(sessionData.sdpAnswer));
                    // } else if (sessionData.errorMessage) {
                    //    console.error("Error from server:", sessionData.errorMessage);
                    // }
                    console.log('Offer created and set as local description:', offer);
                    // This is where you'd send 'offer' to your server.
                    // Your server would then interact with Bandwidth and eventually send back an answer.
                } catch (e) {
                    console.error('Error creating offer:', e);
                }
            }
            ```
        *   **Example of handling a received offer and creating an answer (client receives):**
            ```javascript
            // async function handleReceivedOffer(offerSdp) {
            //     if (!pc) createPeerConnection();
            //     try {
            //         await pc.setRemoteDescription(new RTCSessionDescription(offerSdp));
            //         const answer = await pc.createAnswer();
            //         await pc.setLocalDescription(answer);
            //         // Send 'answer' back to the signaling server / other peer
            //         // Example: sendMessageToServer({ type: 'answer', sdp: answer });
            //     } catch (e) {
            //         console.error('Error handling offer/creating answer:', e);
            //     }
            // }
            ```
        *   **Handling received ICE candidates:**
            ```javascript
            // async function handleReceivedCandidate(candidate) {
            //     try {
            //         if (candidate) {
            //             await pc.addIceCandidate(new RTCIceCandidate(candidate));
            //         }
            //     } catch (e) {
            //         console.error('Error adding received ICE candidate', e);
            //     }
            // }
            ```

    *   **Connecting to UI Elements:**
        ```javascript
        // document.getElementById('callButton').onclick = async () => {
        //     // This is a simplified call initiation.
        //     // In a real scenario, this would trigger the signaling flow (e.g., makeCall function)
        //     // and then your server would use Bandwidth to call the PSTN number.
        //     // The actual WebRTC connection might be to Bandwidth's media server
        //     // or a conference.
        //     const phoneNumber = document.getElementById('phoneNumber').value;
        //     if (!phoneNumber) {
        //         alert('Please enter a phone number.');
        //         return;
        //     }
        //     console.log(`Attempting to call ${phoneNumber}`);
        //     // This is where you'd call your server's endpoint (e.g., /initiate-call from server-side example)
        //     // That server endpoint would then use Bandwidth API to make the PSTN call.
        //     // The server would also handle the signaling to connect the WebRTC client
        //     // to the call (e.g., by providing an SDP answer or conference details).
        //
        //     // For demonstration, let's assume makeCall() handles the WebRTC part
        //     await makeCall(); // This would typically be more integrated with server communication
        //     document.getElementById('callButton').disabled = true;
        //     document.getElementById('hangupButton').disabled = false;
        // };

        // document.getElementById('hangupButton').onclick = () => {
        //     if (pc) {
        //         pc.close();
        //         pc = null;
        //     }
        //     if (localStream) {
        //         localStream.getTracks().forEach(track => track.stop());
        //         localStream = null;
        //     }
        //     localAudio.srcObject = null;
        //     remoteAudio.srcObject = null;
        //     document.getElementById('callButton').disabled = false;
        //     document.getElementById('hangupButton').disabled = true;
        //     // Also notify your server to hang up the Bandwidth call leg if necessary.
        // };
        ```

    *   **Signaling Server Communication:**
        *   You'll need a way for the client to communicate with your server for signaling (e.g., using WebSockets or HTTP polling). This guide assumes your server-side setup (from the previous section) provides endpoints for this.
        *   The `client.js` would make `fetch` requests to these server endpoints or use a WebSocket connection.

This section provides the foundational client-side WebRTC code. The exact signaling flow and interaction with Bandwidth will depend on how Bandwidth exposes its WebRTC capabilities (direct SDK/API vs. manual bridging via your server).

## Integrating Bandwidth Voice Channels with WebRTC

The integration of WebRTC with Bandwidth's voice channels involves coordinating your server application, the WebRTC client, and Bandwidth's PSTN and conferencing capabilities. The goal is to seamlessly bridge audio between a WebRTC user and a user on the traditional phone network or other WebRTC users.

There are generally two main approaches Bandwidth might offer, or a combination:

1.  **Bandwidth-Managed WebRTC Sessions:**
    *   Bandwidth might provide specific APIs or SDKs (e.g., a JavaScript SDK) that allow your WebRTC client to connect directly to Bandwidth's media infrastructure.
    *   In this model:
        *   Your server would typically request a token or session parameters from Bandwidth.
        *   This information is passed to your WebRTC client.
        *   The client uses Bandwidth's WebRTC SDK or specified mechanism to establish a media session with Bandwidth.
        *   Signaling (SDP, ICE) might be largely handled by Bandwidth's SDK/infrastructure.
        *   Your server then uses Bandwidth's Voice API to connect PSTN calls to this WebRTC session, often by adding the WebRTC "participant" (represented by the session with Bandwidth) to a call or conference.
    *   **Pros:** Potentially simpler client-side implementation as Bandwidth handles more of the WebRTC complexity. Optimized media paths.
    *   **Cons:** Relies on Bandwidth providing such a feature and SDK. Less flexibility if you need custom signaling.

2.  **Server-Mediated Bridging:**
    *   Your server acts as a more active intermediary for signaling and control.
    *   In this model:
        *   The WebRTC client performs the standard offer/answer and ICE candidate exchange, but through your server.
        *   Your server receives the client's SDP offer.
        *   To connect to a PSTN call:
            *   Your server instructs Bandwidth to create a call (e.g., using `client.Call.create`).
            *   When the call is active on Bandwidth's side, Bandwidth's media server has its own SDP characteristics for that call leg.
            *   Your server needs to obtain an SDP representation for the PSTN leg (or a conference port) from Bandwidth. This might be implicit (Bandwidth handles the SDP internally when bridging) or explicit (Bandwidth provides an SDP for your server to use).
            *   Your server then formulates an SDP answer to send back to the WebRTC client, effectively telling the client to send its media to a point where Bandwidth can bridge it with the PSTN leg.
            *   This often involves using Bandwidth's `<Conference>` or `<Bridge>` BXML verbs, or API calls to manage participants in a conference. The WebRTC client essentially becomes a participant in a conference that the PSTN user also joins.
    *   **Pros:** More control over the signaling process. Can be implemented if Bandwidth doesn't have a dedicated WebRTC SDK but offers strong conferencing/bridging APIs.
    *   **Cons:** More complex server-side logic to manage SDP transformation and signaling state.

**Key Integration Points and Flow (Server-Mediated Example - WebRTC to PSTN):**

1.  **Client Initiates:**
    *   User clicks "Call" in the WebRTC client.
    *   Client gets local audio (`getUserMedia`).
    *   Client creates an `RTCPeerConnection`.
    *   Client creates an SDP offer (`pc.createOffer()`, `pc.setLocalDescription()`).
    *   Client sends this SDP offer and the target phone number to your server (e.g., via `fetch` to `/initiate-webrtc-call`).

2.  **Server Processes:**
    *   Your server receives the SDP offer and target number.
    *   It instructs Bandwidth to create an outbound call to the target PSTN number using the Voice API.
        *   The `answerUrl` for this Bandwidth call should point to an endpoint on your server. This endpoint will be triggered when the PSTN user answers.
        *   Crucially, your server needs a way to link this PSTN call leg with the WebRTC client's request. This could be by:
            *   Creating a conference on Bandwidth specifically for this interaction.
            *   Using a unique `tag` when creating the Bandwidth call, which is then available in subsequent webhook events.
    *   **Option A (Conference):**
        *   Server creates a conference via Bandwidth API.
        *   Server responds to the WebRTC client with an SDP answer that directs the client's media to this conference. (How Bandwidth exposes WebRTC participation in conferences is key here – they might provide a specific SIP URI or parameters for the conference that can be translated to an SDP for the WebRTC client).
        *   When the PSTN call is answered (webhook to your server), your server instructs Bandwidth to add the PSTN call leg to the same conference.
    *   **Option B (Direct Bridge - more complex without explicit WebRTC participant API):**
        *   This is harder without direct WebRTC participant handling by Bandwidth. Usually, conferencing is the more straightforward way. If direct bridging is supported, Bandwidth would need to provide a mechanism to get an "answer" SDP from the PSTN leg that your server can relay to the WebRTC client.

3.  **Bandwidth Call Events:**
    *   Bandwidth calls your server's webhook (`answerUrl`) when the PSTN call is answered.
    *   Your server's webhook handler now finalizes the bridge:
        *   If using conferences: It adds the PSTN call leg to the conference the WebRTC user is already (or about to be) connected to.
        *   BXML like `<SpeakSentence>Connecting your call</SpeakSentence><Conference conferenceId="conf-123">mycall</Conference>` might be returned.

4.  **Media Flows:**
    *   WebRTC client sends media to Bandwidth (e.g., to the conference).
    *   Bandwidth media server mixes/bridges audio from the WebRTC client with audio from the PSTN leg.
    *   PSTN user hears WebRTC user, and vice-versa.

**Incoming Call (PSTN to WebRTC):**

1.  **Bandwidth Receives Call:**
    *   PSTN user calls your Bandwidth number.
    *   Bandwidth sends an event to your application's incoming call webhook.

2.  **Server Processes:**
    *   Your server receives the incoming call notification.
    *   It needs to alert the appropriate WebRTC client(s). (This requires some client/user presence and notification mechanism, e.g., WebSockets).
    *   Server might immediately place the incoming PSTN call into a new conference.
    *   Server sends a signal to the WebRTC client (e.g., "incomingCall" message with conference details or an SDP offer if your server is generating it based on Bandwidth's media endpoint).

3.  **Client Responds:**
    *   WebRTC client UI shows an incoming call.
    *   If user accepts:
        *   Client gets local audio, creates `RTCPeerConnection`.
        *   If server sent an offer, client creates an answer (`pc.setRemoteDescription(offer)`, `pc.createAnswer()`, `pc.setLocalDescription(answer)`), and sends answer to server.
        *   If client needs to initiate, it creates an offer and sends to server.
        *   The client then connects its media to the conference/bridge point indicated by the server (derived from Bandwidth).

4.  **Server Finalizes Bridge:**
    *   Server receives SDP answer from client (if applicable).
    *   Ensures WebRTC client is "connected" to the same conference as the PSTN leg.

**Key Bandwidth API Features to Use:**

*   **`/calls` endpoint:** To create outbound calls.
*   **BXML:** `<Conference>`, `<Bridge>`, `<SpeakSentence>`, `<PlayAudio>`, `<Transfer>` to control call flow.
*   **Webhooks:** For call events (incoming call, answer, hangup, etc.).
*   **`/conferences` endpoint (if available):** To manage conferences programmatically.
*   **Participant API (if Bandwidth has one specifically for WebRTC/SIP):** To manage how WebRTC users join calls/conferences.

The exact details will heavily depend on the specifics of Bandwidth's WebRTC support. If they offer a client-side SDK for WebRTC, the process might be more streamlined, with the SDK handling much of the SDP negotiation with Bandwidth's infrastructure. If not, the server-mediated approach using conferences is a common pattern.

## Debugging Techniques and Tools

Debugging WebRTC applications can be challenging due to the multiple components involved (client, server, signaling, network, Bandwidth platform). Here's a breakdown of common issues and tools:

**1. Client-Side Debugging (Browser):**

*   **Browser Developer Tools:**
    *   **Console:** Check for JavaScript errors, log SDP offers/answers, ICE candidates, and PeerConnection states. Use `console.log()`, `console.warn()`, `console.error()` extensively in your `client.js`.
    *   **Network Tab:** Inspect HTTP requests/responses for signaling. If using WebSockets, some browsers have a WebSockets frame inspection tool.
    *   **WebRTC Internals:**
        *   **Chrome:** `chrome://webrtc-internals`
        *   **Firefox:** `about:webrtc`
        *   These pages provide a wealth of information about active `RTCPeerConnection` instances, including:
            *   ICE candidate gathering and connection state.
            *   SDP offer/answer exchanges.
            *   Statistics on sent/received media (bitrate, packet loss, jitter).
            *   getUserMedia calls.
    *   **Media Tab (Firefox):** Useful for inspecting media streams and associated devices.

*   **Common Client-Side Issues:**
    *   **Permissions:** `getUserMedia` failing due to lack of microphone/camera permissions. Ensure users grant access.
    *   **Signaling Errors:** Incorrectly formatted SDPs, ICE candidates not reaching the other peer, or issues with your signaling server communication. Log all signaling messages.
    *   **ICE Failures:**
        *   No ICE candidates generated: Check STUN/TURN server configuration.
        *   No suitable ICE candidate pair found: Often due to restrictive firewalls or NATs. TURN servers are essential here. `webrtc-internals` will show ICE state.
    *   **`RTCPeerConnection` State Changes:** Monitor `pc.iceConnectionState`, `pc.connectionState`. States like `failed`, `disconnected`, or `closed` indicate problems.
        *   `iceConnectionState === 'failed'`: Big red flag. Often NAT traversal or firewall issues.
    *   **Audio/Video Not Flowing:**
        *   Check `ontrack` event is firing and `remoteAudio.srcObject` is being set.
        *   Verify tracks are added to the `RTCPeerConnection` on the sending side.
        *   `webrtc-internals` stats can show if media is being sent/received.
    *   **Cross-Browser Issues:** WebRTC implementations can have subtle differences. Test in target browsers. Adapter.js library can help shim differences.

**2. Server-Side Debugging:**

*   **Logging:** Implement comprehensive logging in your server application. Log:
    *   Incoming requests from clients.
    *   Interactions with the Bandwidth API (requests sent, responses received).
    *   Webhook events received from Bandwidth.
    *   Session state changes.
    *   SDP offers/answers being processed or relayed.
*   **Bandwidth API Logs:**
    *   Check the Bandwidth Dashboard for API logs. This will show the requests your server makes to Bandwidth and the responses Bandwidth sends back, including any errors.
    *   Look at call detail records and BXML execution logs if available.
*   **Webhook Debugging:**
    *   Use tools like ngrok to expose your local server. Ngrok's web interface (`http://localhost:4040` by default) shows all requests to your tunnel, which is invaluable for inspecting webhook payloads from Bandwidth.
    *   Ensure your server responds correctly to webhooks (e.g., with a `200 OK` or valid BXML).
*   **Common Server-Side Issues:**
    *   **Authentication Errors:** Incorrect API credentials for Bandwidth.
    *   **Incorrect API Usage:** Malformed requests to Bandwidth API. Check Bandwidth API documentation for correct parameters and formats.
    *   **Callback Handling Errors:** Logic errors in your webhook handlers.
    *   **Session Management:** Bugs in how your server tracks users, calls, and WebRTC sessions.
    *   **BXML Errors:** Invalid BXML returned to Bandwidth. Bandwidth logs should indicate these.

**3. Signaling Debugging:**

*   **Log Everything:** Log all signaling messages (SDP offers/answers, ICE candidates) on both the client and server.
*   **Verify Message Flow:** Ensure messages are reaching their intended destination.
*   **Timing Issues:** Race conditions in signaling can occur.
*   **SDP Content:**
    *   Inspect SDPs for correctness. Are codecs compatible? Is media information correct?
    *   Online SDP parsers/validators can be helpful.

**4. Network Debugging:**

*   **Firewalls/NATs:** The most common source of WebRTC connection problems.
    *   STUN helps discover public IP/ports.
    *   TURN relays media when direct peer-to-peer connection fails. Ensure your TURN server is correctly configured and accessible by clients. Test with a public TURN server first if unsure.
*   **Packet Loss/Jitter:** Use `webrtc-internals` to check media quality statistics.
*   **Wireshark/tcpdump:** For deep network analysis, you can capture network traffic on the client or server to see RTP packets and signaling messages (though signaling is often over HTTPS).

**5. Bandwidth Platform Specifics:**

*   **Rate Limits:** Ensure you're not exceeding API rate limits.
*   **Account Status:** Verify your Bandwidth account is active and has funds if required.
*   **Number Provisioning:** Ensure the phone numbers are correctly provisioned and assigned to your application.
*   **Application Configuration:** Double-check callback URLs and other settings in your Bandwidth application configuration.
*   **Consult Bandwidth Support/Docs:** If you suspect an issue with the Bandwidth platform itself, or if their API behavior is unclear, check their status page, documentation, and contact their support.

**General Debugging Strategy:**

1.  **Isolate the Problem:** Is it client-side, server-side, signaling, network, or Bandwidth?
2.  **Start Simple:** Test `getUserMedia` first. Then a simple loopback `RTCPeerConnection`. Then add signaling. Then integrate Bandwidth.
3.  **Reproduce Consistently:** Try to find steps to reliably reproduce the issue.
4.  **Check Logs Everywhere:** Browser console, `webrtc-internals`, server logs, Bandwidth dashboard logs.
5.  **Simplify:** Temporarily remove complex features to narrow down the cause.
6.  **Test with Known Good Configurations:** Use public STUN servers. Test with a simple echo test if Bandwidth provides one.

By systematically applying these techniques and using the available tools, you can effectively troubleshoot and resolve issues in your WebRTC prototype.

## Example WebRTC Client (Conceptual)

This section provides a conceptual HTML and JavaScript example for a very basic WebRTC client that could be adapted to work with the server-side logic discussed earlier.

**Assumptions:**

*   Your server has an endpoint like `/wrtc/initiate-call` that accepts a target phone number and an SDP offer. It returns an SDP answer.
*   Your server has an endpoint like `/wrtc/send-ice-candidate` to relay ICE candidates.
*   Your server can push ICE candidates received from the Bandwidth side to the client (e.g., via WebSockets, which is not shown in this simplified HTTP example). For simplicity, this example focuses on client-sent candidates.

**`index.html`:**

```html
<!DOCTYPE html>
<html>
<head>
    <title>Bandwidth WebRTC Proto</title>
    <style>
        body { font-family: sans-serif; margin: 20px; }
        video, audio { margin-bottom: 10px; background-color: #f0f0f0; }
        input, button { padding: 8px; margin-right: 5px; }
        .container { max-width: 500px; }
        .hidden { display: none; }
    </style>
</head>
<body>
    <div class="container">
        <h1>WebRTC + Bandwidth Voice</h1>

        <div>
            <h2>Local Audio</h2>
            <audio id="localAudio" controls muted playsinline></audio>
        </div>
        <div>
            <h2>Remote Audio (from PSTN)</h2>
            <audio id="remoteAudio" controls playsinline></audio>
        </div>

        <hr>

        <div>
            <input type="text" id="phoneNumber" placeholder="E.g., +15551234567">
            <button id="callButton">Call</button>
            <button id="hangupButton" disabled>Hang Up</button>
        </div>

        <div id="status">Not connected</div>
    </div>

    <script src="client.js"></script>
    <!--
        Remember to replace 'client.js' with the actual path if it's in a subdirectory.
        This basic HTML structure can be expanded with more UI elements and styling.
    -->
</body>
</html>
```

**`client.js`:**

```javascript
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
```

**To make this example functional, you would need to:**

1.  **Implement the Server-Side Endpoints as described in the "Server-Side Setup" section:**
    *   An endpoint like `/wrtc/initiate-call` (or `/wrtc/initiate-session`) that:
        *   Receives `sdpOffer`, `toPhoneNumber`, and a client `sessionId`.
        *   Uses the Bandwidth Voice API to make an outbound call to `toPhoneNumber`. The `answerUrl` for this call should point back to an endpoint on your server. Use the `tag` parameter to include the `sessionId` so you can correlate the Bandwidth call with the WebRTC client.
        *   Manages the SDP exchange with Bandwidth's media services. This usually involves either:
            *   Placing the Bandwidth call into a conference and then providing the WebRTC client with details (like an SDP answer or connection parameters) to join that same conference.
            *   Or, if Bandwidth supports it, directly getting an SDP answer from the PSTN leg to send back to the WebRTC client.
        *   Returns an `sdpAnswer` (and potentially initial ICE candidates from Bandwidth's side, if applicable) to the client.
    *   An endpoint like `/wrtc/send-ice-candidate` (likely via WebSocket in a real app):
        *   Receives `candidate` and `sessionId` from the client.
        *   Forwards this ICE candidate to the appropriate Bandwidth call leg/media endpoint if Bandwidth's specific WebRTC setup requires this. Often, after the initial SDP exchange, the client might exchange ICE candidates directly with Bandwidth's media servers, or Bandwidth uses ICE-lite (server only gathers candidates). **Consult Bandwidth's WebRTC documentation for their specific ICE handling requirements.**
    *   An endpoint like `/wrtc/hangup`:
        *   Receives `sessionId`.
        *   Uses the Bandwidth API to find the associated Bandwidth `callId` (e.g., from stored session data) and terminate that PSTN call leg.
    *   **Mechanism to send ICE candidates from Bandwidth to Client:** If Bandwidth's media server generates ICE candidates that the client *must* receive (common in full ICE), your server must have a way to push these to the correct client via its `sessionId` (WebSockets are ideal for this). The `pc.addIceCandidate(new RTCIceCandidate(candidate))` method on the client would then be used.

2.  **Refine Signaling with WebSockets:**
    *   For a production-ready application, replace all signaling currently conceptualized over HTTP (`/wrtc/send-ice-candidate`, and any server-to-client pushes) with a persistent WebSocket connection. This allows for efficient, bidirectional real-time communication, which is essential for:
        *   Relaying ICE candidates from the client to the server (and potentially to Bandwidth).
        *   Pushing ICE candidates from the server (originating from Bandwidth) to the client.
        *   Signaling incoming calls from the PSTN to the WebRTC client.
        *   Sending other real-time call status updates.

3.  **Error Handling and State Management:**
    *   Implement more comprehensive error handling on both client and server.
    *   Manage client, call, and signaling states more robustly (e.g., `idle`, `calling`, `active`, `ended`).

This example provides a starting point. **The specifics of the signaling logic and interaction with Bandwidth's media services are critical and depend entirely on Bandwidth's exact WebRTC integration offerings.** Always refer to Bandwidth's latest official WebRTC documentation and examples for the most accurate implementation details.
