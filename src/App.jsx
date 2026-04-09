import React, { useState, useEffect, useRef } from 'react';

function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [mode, setMode] = useState('text'); // 'text' or 'image'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const chatEndRef = useRef(null);

  const OPENROUTER_API_KEY = import.meta.env.VITE_OPENROUTER_API_KEY;
  const HUGGINGFACE_API_KEY = import.meta.env.VITE_HUGGINGFACE_API_KEY;

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const sendMessageToAI = async (userInput) => {
    const apiMessages = [...messages, { role: 'user', content: userInput }].map((msg) => ({
      role: msg.type === 'error' ? 'user' : msg.role,
      content: msg.content,
    }));

    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'openai/gpt-3.5-turbo',
          messages: apiMessages
        })
      });

      if (!response.ok) throw new Error(`Status ${response.status}: Failed to get text response.`);
      
      const data = await response.json();
      console.log("Chat Response:", data);
      return { role: 'bot', content: data.choices[0].message.content, type: 'text' };
    } catch (err) {
      throw err;
    }
  };

  const generateImageAI = async (prompt) => {
    try {
      const response = await fetch(
        'https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell',
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${HUGGINGFACE_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ inputs: prompt }),
        }
      );

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Status ${response.status}: Failed to generate image.`);
      }

      const blob = await response.blob();
      const imageUrl = URL.createObjectURL(blob);
      console.log("Image Generated:", imageUrl);
      return { role: 'bot', content: imageUrl, type: 'image' };
    } catch (err) {
      throw err;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const prompt = input.trim();
    if (!prompt) return;

    // Check API Keys
    const keyMissing = mode === 'text' ? !OPENROUTER_API_KEY : !HUGGINGFACE_API_KEY;
    if (keyMissing) {
      setError(`API key for ${mode === 'text' ? 'OpenRouter' : 'Hugging Face'} is missing.`);
      return;
    }

    const userMessage = { role: 'user', content: prompt, type: 'text' };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      let responseMessage;
      if (mode === 'text') {
        responseMessage = await sendMessageToAI(prompt);
      } else {
        responseMessage = await generateImageAI(prompt);
      }
      setMessages(prev => [...prev, responseMessage]);
    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>AI Studio</h1>
      </header>

      <main className="chat-container">
        {messages.length === 0 && (
          <div className="empty-chat">
            <div className="icon">✨</div>
            <h2>How can I help you today?</h2>
            <p>Switch to Image Mode to generate art, or Text Mode to chat.</p>
          </div>
        )}

        {messages.map((msg, index) => (
          <div key={index} className={`message-row ${msg.role}`}>
            <div className="bubble">
              {msg.type === 'image' ? (
                <div className="image-content">
                  <img src={msg.content} alt="AI Generated" />
                  <a href={msg.content} download={`ai-image-${index}.png`} className="download-link">Download</a>
                </div>
              ) : (
                msg.content
              )}
            </div>
          </div>
        ))}
        
        {loading && (
          <div className="message-row bot">
            <div className="bubble">
              <div className="dot-typing">
                <div className="dot"></div>
                <div className="dot"></div>
                <div className="dot"></div>
              </div>
            </div>
            <div className="status-indicator">
              {mode === 'text' ? 'Thinking...' : 'Painting your imagination...'}
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </main>

      <footer className="interaction-area">
        {error && (
          <div className="error-banner">
            ⚠️ {error}
          </div>
        )}

        <div className="toggle-container">
          <div className="pill-toggle">
            <button 
              className={mode === 'text' ? 'active' : ''} 
              onClick={() => setMode('text')}
            >
              💬 Text Mode
            </button>
            <button 
              className={mode === 'image' ? 'active' : ''} 
              onClick={() => setMode('image')}
            >
              🎨 Image Mode
            </button>
          </div>
        </div>

        <form className="chat-form" onSubmit={handleSubmit}>
          <input
            type="text"
            placeholder={mode === 'text' ? "Ask me anything..." : "Describe an image to generate..."}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading}
          />
          <button type="submit" className="send-btn" disabled={loading || !input.trim()}>
            {loading ? '...' : '▶'}
          </button>
        </form>
      </footer>
    </div>
  );
}

export default App;
