import { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import gsap from 'gsap';
import './index.css';

function App() {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [uploadedImage, setUploadedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [history, setHistory] = useState([]);

  const [started, setStarted] = useState(false);
  const [isExtension, setIsExtension] = useState(false);
  const landingRef = useRef(null);
  const resultRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    // Check if running as extension
    const checkExtension = () => {
      try {
        const isChrome = typeof chrome !== 'undefined' && !!chrome.runtime && !!chrome.runtime.id;
        const isExtensionProtocol = window.location.protocol === 'chrome-extension:';
        return isChrome || isExtensionProtocol;
      } catch (e) {
        return false;
      }
    };
    const isExt = checkExtension();
    setIsExtension(isExt);

    // If extension, skip landing page
    if (isExt) {
      setStarted(true);
    }

    // Fetch history on mount
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    try {
      const response = await axios.get('http://localhost:3000/api/history');
      setHistory(response.data);
    } catch (err) {
      console.error('Failed to fetch history:', err);
    }
  };

  const loadHistoryItem = (item) => {
    setResult({
      verdict: item.verdict,
      confidence: item.confidence,
      explanation: item.explanation,
      evidence_snippet: item.evidence_snippet,
      source: item.source
    });
    setQuery(item.claim);
    setSidebarOpen(false);
    
    // Animate in the result
    setTimeout(() => {
      if (resultRef.current) {
        gsap.fromTo(resultRef.current,
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.5, ease: "back.out(1.7)" }
        );
      }
    }, 100);
  };

  const handleStart = () => {
    if (landingRef.current) {
      gsap.to(landingRef.current, {
        y: '-100%',
        duration: 0.8,
        ease: 'power4.inOut',
        onComplete: () => setStarted(true)
      });
      setStarted(true);
    } else {
      setStarted(true);
    }
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setUploadedImage(reader.result);
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveImage = () => {
    setUploadedImage(null);
    setImagePreview(null);
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!query.trim() && !uploadedImage) return;

    setLoading(true);
    setError(null);
    setResult(null);

    // Animate out previous result if any
    if (resultRef.current) {
      gsap.to(resultRef.current, { opacity: 0, y: 20, duration: 0.3 });
    }

    try {
      const payload = {
        claim: query || "Analyze this image"
      };
      
      if (uploadedImage) {
        payload.image = uploadedImage;
        payload.context = query || "User uploaded image for fact-checking";
      }

      const response = await axios.post('http://localhost:3000/api/check', payload);

      setResult(response.data);
      
      // Refresh history after new verification
      fetchHistory();


      // Animate in new result
      setTimeout(() => {
        if (resultRef.current) {
          gsap.fromTo(resultRef.current,
            { opacity: 0, y: 20 },
            { opacity: 1, y: 0, duration: 0.5, ease: "back.out(1.7)" }
          );
        }
      }, 100);

    } catch (err) {
      console.error(err);
      setError("Failed to verify claim. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleScan = async () => {
    setLoading(true);
    setError(null);
    setResult(null);

    if (!isExtension) {
      setError("Screen scan only works in Chrome Extension mode.");
      setLoading(false);
      return;
    }

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      if (!tab.url || (!tab.url.startsWith('http://') && !tab.url.startsWith('https://'))) {
        setError("Cannot scan this page. Please try a normal website.");
        setLoading(false);
        return;
      }

      const screenshotUrl = await new Promise((resolve) => {
        chrome.tabs.captureVisibleTab(null, { format: 'png' }, (dataUrl) => {
          resolve(dataUrl);
        });
      });

      const pageText = await new Promise((resolve) => {
        try {
          chrome.tabs.sendMessage(tab.id, { action: "extractText" }, (response) => {
            if (chrome.runtime.lastError) {
              console.warn("Content script error:", chrome.runtime.lastError);
              resolve(""); // Proceed with just image if text fails
            } else {
              resolve(response ? response.text : "");
            }
          });
        } catch (e) {
          console.warn("Message sending failed:", e);
          resolve("");
        }
      });

      const response = await axios.post('http://localhost:3000/api/check', {
        claim: "Analyze this screen content", // AI will extract actual claims via OCR
        image: screenshotUrl,
        context: `Page URL: ${tab.url}\nPage Title: ${tab.title}\n\nExtracted Text:\n${pageText}`
      });

      setResult(response.data);

      setTimeout(() => {
        if (resultRef.current) {
          gsap.fromTo(resultRef.current,
            { opacity: 0, y: 20 },
            { opacity: 1, y: 0, duration: 0.5, ease: "back.out(1.7)" }
          );
        }
      }, 100);

    } catch (err) {
      console.error(err);
      setError("Failed to scan screen. Ensure you are on a valid webpage.");
    } finally {
      setLoading(false);
    }
  };

  const getVerdictClass = (verdict) => {
    if (!verdict) return 'verdict-unverified';
    const v = verdict.toLowerCase();
    if (v.includes('true') || v.includes('correct')) return 'verdict-true';
    if (v.includes('false') || v.includes('incorrect') || v.includes('fake')) return 'verdict-false';
    if (v.includes('mixed') || v.includes('misleading')) return 'verdict-mixed';
    return 'verdict-unverified';
  };

  const getVerdictIcon = (verdict) => {
    if (!verdict) {
      return (
        <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10"/>
          <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
          <line x1="12" y1="17" x2="12.01" y2="17"/>
        </svg>
      );
    }
    const v = verdict.toLowerCase();
    if (v.includes('true') || v.includes('correct')) {
      return (
        <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="#00aa00" strokeWidth="3">
          <circle cx="12" cy="12" r="10" fill="#90EE90"/>
          <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      );
    }
    if (v.includes('false') || v.includes('incorrect') || v.includes('fake')) {
      return (
        <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="#cc0000" strokeWidth="3">
          <circle cx="12" cy="12" r="10" fill="#FFB6C1"/>
          <line x1="15" y1="9" x2="9" y2="15" strokeLinecap="round"/>
          <line x1="9" y1="9" x2="15" y2="15" strokeLinecap="round"/>
        </svg>
      );
    }
    if (v.includes('mixed') || v.includes('misleading')) {
      return (
        <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="#cc8800" strokeWidth="2">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" fill="#FFE4B5"/>
          <line x1="12" y1="9" x2="12" y2="13" strokeLinecap="round"/>
          <line x1="12" y1="17" x2="12.01" y2="17" strokeLinecap="round"/>
        </svg>
      );
    }
    return (
      <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10"/>
        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
        <line x1="12" y1="17" x2="12.01" y2="17"/>
      </svg>
    );
  };

  const getVerdictMessage = (verdict) => {
    if (!verdict) return { title: 'UNVERIFIED', subtitle: 'Could not verify this claim' };
    const v = verdict.toLowerCase();
    if (v.includes('true') || v.includes('correct')) 
      return { title: 'VERIFIED TRUE', subtitle: 'This content is CORRECT' };
    if (v.includes('false') || v.includes('incorrect') || v.includes('fake')) 
      return { title: 'VERIFIED FALSE', subtitle: 'This content is INCORRECT' };
    if (v.includes('mixed') || v.includes('misleading')) 
      return { title: 'PARTIALLY TRUE', subtitle: 'This content is MISLEADING' };
    return { title: 'UNVERIFIED', subtitle: 'Could not verify this claim' };
  };


  const handleBack = () => {
    if (landingRef.current) {
      setStarted(false);
      gsap.fromTo(landingRef.current,
        { y: '-100%' },
        { y: '0%', duration: 0.8, ease: 'power4.inOut' }
      );
    } else {
      setStarted(false);
    }
  };

  return (
    <div className={`app-container ${isExtension ? 'extension-mode' : ''}`}>
      {/* Hamburger Menu Button - Only show after landing page */}
      {(started || isExtension) && (
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          style={{
            position: 'fixed',
            top: '20px',
            left: '20px',
            zIndex: 1001,
            background: 'black',
            color: 'white',
            border: '3px solid black',
            padding: '0.75rem',
            cursor: 'pointer',
            fontFamily: 'var(--font-main)',
            fontSize: '1.5rem',
            lineHeight: '1',
            width: '50px',
            height: '50px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            gap: '4px'
          }}
        >
          <div style={{ width: '24px', height: '3px', background: 'white' }}></div>
          <div style={{ width: '24px', height: '3px', background: 'white' }}></div>
          <div style={{ width: '24px', height: '3px', background: 'white' }}></div>
        </button>
      )}

      {/* Sidebar */}
      <div style={{
        position: 'fixed',
        top: 0,
        left: sidebarOpen ? 0 : '-350px',
        width: '350px',
        height: '100vh',
        background: 'white',
        borderRight: '4px solid black',
        zIndex: 1000,
        transition: 'left 0.3s ease',
        overflowY: 'auto',
        padding: '80px 1rem 1rem 1rem'
      }}>
        <h2 style={{ 
          fontFamily: 'var(--font-main)', 
          fontSize: '1.5rem', 
          marginBottom: '1rem',
          borderBottom: '3px solid black',
          paddingBottom: '0.5rem'
        }}>
          HISTORY
        </h2>
        
        {history.length === 0 ? (
          <p style={{ textAlign: 'center', padding: '2rem', color: '#666' }}>
            No history yet. Start verifying claims!
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {history.map((item) => (
              <div
                key={item._id}
                onClick={() => loadHistoryItem(item)}
                style={{
                  border: '3px solid black',
                  padding: '1rem',
                  cursor: 'pointer',
                  background: 'white',
                  transition: 'background 0.2s'
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = '#f0f0f0'}
                onMouseLeave={(e) => e.currentTarget.style.background = 'white'}
              >
                <div style={{ 
                  fontSize: '0.75rem', 
                  color: '#666',
                  marginBottom: '0.5rem'
                }}>
                  {new Date(item.timestamp).toLocaleDateString()} {new Date(item.timestamp).toLocaleTimeString()}
                </div>
                <div style={{ 
                  fontWeight: 'bold',
                  marginBottom: '0.5rem',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}>
                  {item.claim}
                </div>
                <div style={{
                  display: 'inline-block',
                  padding: '0.25rem 0.5rem',
                  fontSize: '0.75rem',
                  fontWeight: 'bold',
                  border: '2px solid black',
                  background: item.verdict.toLowerCase().includes('true') ? '#90EE90' :
                             item.verdict.toLowerCase().includes('false') ? '#FFB6C1' :
                             item.verdict.toLowerCase().includes('mixed') ? '#FFE4B5' : '#E0E0E0'
                }}>
                  {item.verdict}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Overlay */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            background: 'rgba(0, 0, 0, 0.5)',
            zIndex: 999
          }}
        />
      )}

      {!isExtension && (
        <div ref={landingRef} className="landing-container" style={{ 
          transform: started ? 'translateY(-100%)' : 'translateY(0%)',
          overflowY: 'auto',
          maxHeight: '100vh',
          padding: '0'
        }}>
          {/* Header Section */}
          <header style={{
            background: 'linear-gradient(135deg, #000 0%, #333 100%)',
            color: 'white',
            padding: '3rem 2rem',
            borderBottom: '6px solid #FFD700',
            textAlign: 'center'
          }}>
            <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
              <h1 style={{ 
                marginBottom: '0.5rem',
                fontSize: '4rem',
                fontWeight: '900',
                textTransform: 'uppercase',
                letterSpacing: '4px',
                textShadow: '4px 4px 0 rgba(255, 215, 0, 0.3)',
                color: '#FFFFFF !important',
                fontFamily: 'var(--font-main)'
              }}>FEZI</h1>
              <p style={{ 
                marginBottom: '1rem',
                fontSize: '1.5rem',
                letterSpacing: '2px',
                fontWeight: 'bold',
                color: '#FFFFFF',
                fontFamily: 'var(--font-main)'
              }}>THE TRUTH IS OUT THERE. WE FIND IT.</p>
              <p style={{ 
                fontSize: '1.1rem', 
                maxWidth: '800px', 
                margin: '1.5rem auto 0', 
                lineHeight: '1.8',
                color: '#FFFFFF',
                fontFamily: 'var(--font-main)'
              }}>
                Combat misinformation with AI-powered fact verification. FEZI uses advanced multimodal analysis, 
                Google Fact Check Tools, and web scraping to deliver instant, accurate verdicts on any claim.
              </p>
            </div>
          </header>

          <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '2rem 1rem' }}>

            {/* Stats Bar */}
            <div style={{ 
              display: 'flex', 
              gap: '2rem', 
              marginBottom: '3rem', 
              flexWrap: 'wrap', 
              justifyContent: 'center',
              padding: '2rem',
              border: '4px solid black',
              background: 'white'
            }}>
              <div style={{ textAlign: 'center', minWidth: '150px' }}>
                <div style={{ fontSize: '3rem', fontWeight: 'bold', color: '#000' }}>AI</div>
                <div style={{ fontSize: '0.9rem', textTransform: 'uppercase', fontWeight: 'bold' }}>Powered Analysis</div>
              </div>
              <div style={{ textAlign: 'center', minWidth: '150px' }}>
                <div style={{ fontSize: '3rem', fontWeight: 'bold', color: '#000' }}>OCR</div>
                <div style={{ fontSize: '0.9rem', textTransform: 'uppercase', fontWeight: 'bold' }}>Image Scanning</div>
              </div>
              <div style={{ textAlign: 'center', minWidth: '150px' }}>
                <div style={{ fontSize: '3rem', fontWeight: 'bold', color: '#000' }}>24/7</div>
                <div style={{ fontSize: '0.9rem', textTransform: 'uppercase', fontWeight: 'bold' }}>Real-Time Checks</div>
              </div>
            </div>

            {/* Features Grid */}
            <h2 style={{ 
              fontSize: '2.5rem', 
              fontWeight: 'bold', 
              marginBottom: '2rem', 
              textAlign: 'center',
              borderBottom: '4px solid black',
              paddingBottom: '1rem',
              textTransform: 'uppercase'
            }}>
              FEATURES
            </h2>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '2rem', marginBottom: '3rem' }}>
              <div className="retro-card" style={{ padding: '2rem' }}>
                <h3 style={{ textTransform: 'uppercase', marginBottom: '1rem', borderBottom: '3px solid black', paddingBottom: '0.5rem', fontSize: '1.3rem' }}>
                  🤖 AI Powered
                </h3>
                <p style={{ fontSize: '1rem', lineHeight: '1.6', marginBottom: '1rem' }}>
                  Advanced multimodal analysis using Qwen VL 30B model to process both text and images.
                </p>
                <ul style={{ fontSize: '0.9rem', lineHeight: '1.8', paddingLeft: '1.5rem' }}>
                  <li>Natural language understanding</li>
                  <li>Image OCR & analysis</li>
                  <li>Context-aware verification</li>
                  <li>Multi-language support</li>
                </ul>
              </div>

              <div className="retro-card" style={{ padding: '2rem' }}>
                <h3 style={{ textTransform: 'uppercase', marginBottom: '1rem', borderBottom: '3px solid black', paddingBottom: '0.5rem', fontSize: '1.3rem' }}>
                  ⚡ Instant Check
                </h3>
                <p style={{ fontSize: '1rem', lineHeight: '1.6', marginBottom: '1rem' }}>
                  Real-time verification against global fact-checking databases and trusted sources.
                </p>
                <ul style={{ fontSize: '0.9rem', lineHeight: '1.8', paddingLeft: '1.5rem' }}>
                  <li>Google Fact Check Tools API</li>
                  <li>Web scraping from 50+ sources</li>
                  <li>Confidence score metrics</li>
                  <li>Evidence-based verdicts</li>
                </ul>
              </div>

              <div className="retro-card" style={{ padding: '2rem' }}>
                <h3 style={{ textTransform: 'uppercase', marginBottom: '1rem', borderBottom: '3px solid black', paddingBottom: '0.5rem', fontSize: '1.3rem' }}>
                  🔌 Chrome Extension
                </h3>
                <p style={{ fontSize: '1rem', lineHeight: '1.6', marginBottom: '1rem' }}>
                  Seamlessly integrated into Chrome for one-click fact-checking while you browse.
                </p>
                <ul style={{ fontSize: '0.9rem', lineHeight: '1.8', paddingLeft: '1.5rem' }}>
                  <li>Screen scanning capability</li>
                  <li>Page content analysis</li>
                  <li>Interactive Q&A chat</li>
                  <li>History tracking</li>
                </ul>
              </div>

              <div className="retro-card" style={{ padding: '2rem' }}>
                <h3 style={{ textTransform: 'uppercase', marginBottom: '1rem', borderBottom: '3px solid black', paddingBottom: '0.5rem', fontSize: '1.3rem' }}>
                  📊 Smart Analytics
                </h3>
                <p style={{ fontSize: '1rem', lineHeight: '1.6', marginBottom: '1rem' }}>
                  Comprehensive verification with detailed explanations and source citations.
                </p>
                <ul style={{ fontSize: '0.9rem', lineHeight: '1.8', paddingLeft: '1.5rem' }}>
                  <li>Confidence percentage</li>
                  <li>Detailed explanations</li>
                  <li>Source verification</li>
                  <li>Evidence snippets</li>
                </ul>
              </div>

              <div className="retro-card" style={{ padding: '2rem' }}>
                <h3 style={{ textTransform: 'uppercase', marginBottom: '1rem', borderBottom: '3px solid black', paddingBottom: '0.5rem', fontSize: '1.3rem' }}>
                  🖼️ Image Analysis
                </h3>
                <p style={{ fontSize: '1rem', lineHeight: '1.6', marginBottom: '1rem' }}>
                  Upload screenshots, memes, or any image to extract and verify claims automatically.
                </p>
                <ul style={{ fontSize: '0.9rem', lineHeight: '1.8', paddingLeft: '1.5rem' }}>
                  <li>Optical Character Recognition</li>
                  <li>Visual content analysis</li>
                  <li>Claim extraction from images</li>
                  <li>Screenshot verification</li>
                </ul>
              </div>

              <div className="retro-card" style={{ padding: '2rem' }}>
                <h3 style={{ textTransform: 'uppercase', marginBottom: '1rem', borderBottom: '3px solid black', paddingBottom: '0.5rem', fontSize: '1.3rem' }}>
                  💬 Interactive Chat
                </h3>
                <p style={{ fontSize: '1rem', lineHeight: '1.6', marginBottom: '1rem' }}>
                  Ask follow-up questions about verified claims and get detailed explanations.
                </p>
                <ul style={{ fontSize: '0.9rem', lineHeight: '1.8', paddingLeft: '1.5rem' }}>
                  <li>Context-aware responses</li>
                  <li>Follow-up questions</li>
                  <li>Detailed clarifications</li>
                  <li>Conversation history</li>
                </ul>
              </div>
            </div>

            {/* Get Started Button */}
            <div style={{ textAlign: 'center', margin: '3rem 0' }}>
              <button className="get-started-btn" onClick={handleStart} style={{ 
                fontSize: '1.5rem', 
                padding: '1.5rem 3rem',
                boxShadow: '8px 8px 0 rgba(0,0,0,0.3)',
                transition: 'all 0.3s'
              }}>
                GET STARTED →
              </button>
            </div>

            {/* How It Works Section */}
            <h2 style={{ 
              fontSize: '2.5rem', 
              fontWeight: 'bold', 
              marginBottom: '2rem', 
              textAlign: 'center',
              borderBottom: '4px solid black',
              paddingBottom: '1rem',
              textTransform: 'uppercase'
            }}>
              HOW IT WORKS
            </h2>

            <div style={{ marginBottom: '3rem' }}>
              <div style={{ display: 'flex', gap: '2rem', marginBottom: '2rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <div style={{ 
                  minWidth: '80px', 
                  height: '80px', 
                  border: '4px solid black', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  fontSize: '2rem',
                  fontWeight: 'bold',
                  background: '#90EE90'
                }}>1</div>
                <div style={{ flex: 1, minWidth: '250px' }}>
                  <h3 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '0.5rem', textTransform: 'uppercase' }}>
                    Enter or Upload Claim
                  </h3>
                  <p style={{ fontSize: '1rem', lineHeight: '1.6' }}>
                    Type any claim, paste text, or upload an image/screenshot containing information you want to verify.
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '2rem', marginBottom: '2rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <div style={{ 
                  minWidth: '80px', 
                  height: '80px', 
                  border: '4px solid black', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  fontSize: '2rem',
                  fontWeight: 'bold',
                  background: '#FFE4B5'
                }}>2</div>
                <div style={{ flex: 1, minWidth: '250px' }}>
                  <h3 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '0.5rem', textTransform: 'uppercase' }}>
                    AI Analysis
                  </h3>
                  <p style={{ fontSize: '1rem', lineHeight: '1.6' }}>
                    Our AI extracts claims from text/images, searches fact-check databases, scrapes trusted sources, and analyzes the evidence.
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '2rem', marginBottom: '2rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <div style={{ 
                  minWidth: '80px', 
                  height: '80px', 
                  border: '4px solid black', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  fontSize: '2rem',
                  fontWeight: 'bold',
                  background: '#FFB6C1'
                }}>3</div>
                <div style={{ flex: 1, minWidth: '250px' }}>
                  <h3 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '0.5rem', textTransform: 'uppercase' }}>
                    Get Verdict
                  </h3>
                  <p style={{ fontSize: '1rem', lineHeight: '1.6' }}>
                    Receive a clear verdict (TRUE/FALSE/MIXED/UNVERIFIED) with confidence score, detailed explanation, and evidence sources.
                  </p>
                </div>
              </div>
            </div>

            {/* Trust & Safety */}
            <div style={{ 
              border: '4px solid black', 
              padding: '2rem', 
              marginBottom: '3rem',
              background: '#f9f9f9'
            }}>
              <h2 style={{ 
                fontSize: '2rem', 
                fontWeight: 'bold', 
                marginBottom: '1.5rem', 
                textTransform: 'uppercase',
                borderBottom: '3px solid black',
                paddingBottom: '0.75rem'
              }}>
                TRUSTED SOURCES
              </h2>
              <p style={{ fontSize: '1rem', lineHeight: '1.8', marginBottom: '1rem' }}>
                FEZI aggregates fact-checks from multiple verified sources including:
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', fontSize: '0.95rem' }}>
                <div>✓ Google Fact Check Tools</div>
                <div>✓ FactCheck.org</div>
                <div>✓ Alt News</div>
                <div>✓ Boom Live</div>
                <div>✓ Snopes</div>
                <div>✓ PolitiFact</div>
                <div>✓ 50+ more sources</div>
              </div>
            </div>

            <p style={{ fontSize: '0.9rem', color: '#666', textAlign: 'center', marginTop: '2rem' }}>
              Built with ❤️ for truth seekers • Open Source • Privacy Focused
            </p>
          </div>
        </div>
      )}

      <div style={{ position: 'relative', width: '100%', maxWidth: '800px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>        
        <h1 className="logo">FEZI</h1>        <div className="search-container retro-card" style={{ textAlign: 'center' }}>
          {isExtension ? (
            <>
              <p style={{ marginBottom: '2rem', color: 'var(--text-color)' }}>
                SCAN CURRENT PAGE FOR TRUTH.
              </p>

              <button
                type="button"
                className="retro-btn"
                onClick={handleScan}
                disabled={loading}
              >
                {loading ? 'ANALYZING...' : 'START SCANNING'}
              </button>
            </>
          ) : (
            <>
              <form onSubmit={handleSearch} className="input-group">
                <input
                  ref={inputRef}
                  type="text"
                  placeholder="ENTER CLAIM..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <button type="submit" className="retro-btn" disabled={loading}>
                  {loading ? '...' : 'VERIFY'}
                </button>
              </form>
              
              <div style={{ marginTop: '1.5rem', borderTop: '3px solid black', paddingTop: '1.5rem' }}>
                <p style={{ marginBottom: '1rem', fontWeight: 'bold' }}>OR UPLOAD AN IMAGE:</p>
                
                {imagePreview ? (
                  <div style={{ position: 'relative', marginBottom: '1rem' }}>
                    <img 
                      src={imagePreview} 
                      alt="Preview" 
                      style={{ 
                        maxWidth: '100%', 
                        maxHeight: '200px', 
                        border: '3px solid black',
                        objectFit: 'contain'
                      }} 
                    />
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      style={{
                        position: 'absolute',
                        top: '10px',
                        right: '10px',
                        background: 'black',
                        color: 'white',
                        border: 'none',
                        padding: '0.5rem 1rem',
                        cursor: 'pointer',
                        fontFamily: 'var(--font-main)',
                        fontWeight: 'bold'
                      }}
                    >
                      ✕ REMOVE
                    </button>
                  </div>
                ) : (
                  <label style={{ 
                    display: 'block',
                    padding: '2rem',
                    border: '3px dashed black',
                    cursor: 'pointer',
                    textAlign: 'center',
                    fontWeight: 'bold'
                  }}>
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={handleImageUpload}
                      style={{ display: 'none' }}
                    />
                    📁 CLICK TO CHOOSE IMAGE
                  </label>
                )}
                
                {uploadedImage && (
                  <button
                    type="button"
                    onClick={handleSearch}
                    className="retro-btn"
                    disabled={loading}
                    style={{ marginTop: '1rem', width: '100%' }}
                  >
                    {loading ? 'ANALYZING IMAGE...' : 'VERIFY IMAGE'}
                  </button>
                )}
              </div>
            </>
          )}

          {error && <div style={{ color: 'var(--text-color)', marginTop: '1.5rem', fontWeight: 'bold' }}>ERROR: {error}</div>}
        </div>

        {result && (
          <div ref={resultRef} className="result-card">
            <div className="verdict-alert" style={{
              textAlign: 'center',
              padding: '2rem',
              marginBottom: '1.5rem',
              border: '4px solid black',
              backgroundColor: getVerdictClass(result.verdict) === 'verdict-true' ? '#90EE90' : 
                               getVerdictClass(result.verdict) === 'verdict-false' ? '#FFB6C1' : 
                               getVerdictClass(result.verdict) === 'verdict-mixed' ? '#FFE4B5' : '#E0E0E0'
            }}>
              <div style={{ marginBottom: '1rem', display: 'flex', justifyContent: 'center' }}>
                {getVerdictIcon(result.verdict)}
              </div>
              <h2 style={{ fontSize: '2rem', fontWeight: 'bold', margin: '0.5rem 0', textTransform: 'uppercase' }}>
                {getVerdictMessage(result.verdict).title}
              </h2>
              <p style={{ fontSize: '1.2rem', fontWeight: 'bold', marginTop: '0.5rem' }}>
                {getVerdictMessage(result.verdict).subtitle}
              </p>
            </div>

            <div className="result-header">
              <span className={`verdict-badge ${getVerdictClass(result.verdict)}`}>
                {result.verdict || "UNVERIFIED"}
              </span>
              <div className="confidence-meter">
                <span>CONFIDENCE: {result.confidence}%</span>
                <div className="meter-bar">
                  <div
                    className="meter-fill"
                    style={{ width: `${result.confidence}%`, backgroundColor: '#000' }}
                  ></div>
                </div>
              </div>
            </div>

            <div className="explanation">
              {result.explanation}
            </div>

            <div className="evidence-box">
              <strong>EVIDENCE:</strong><br />
              {result.evidence_snippet}
            </div>

            <div style={{ marginTop: '1rem', fontSize: '0.8rem', textAlign: 'right' }}>
              SOURCE: {result.source}
            </div>
          </div>
        )}
      </div>
      
      {/* Back Button - Bottom Left */}
      {!isExtension && started && (
        <button
          onClick={handleBack}
          style={{
            position: 'fixed',
            bottom: '20px',
            left: '20px',
            background: 'black',
            color: 'white',
            border: '4px solid black',
            padding: '1rem 2rem',
            cursor: 'pointer',
            fontFamily: 'var(--font-main)',
            fontWeight: 'bold',
            fontSize: '1.2rem',
            transition: 'all 0.2s',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            zIndex: 900
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateX(-5px)';
            e.currentTarget.style.boxShadow = '5px 5px 0 rgba(0,0,0,0.3)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'translateX(0)';
            e.currentTarget.style.boxShadow = 'none';
          }}
        >
          <span style={{ fontSize: '1.5rem' }}>←</span> BACK
        </button>
      )}
    </div>
  );
}

export default App;
