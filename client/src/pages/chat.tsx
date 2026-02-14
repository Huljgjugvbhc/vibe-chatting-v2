import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTheme } from "@/components/theme-provider";
import { useToast } from "@/hooks/use-toast";
import { useWebSocket } from "@/hooks/use-websocket";
import { useVoiceChat } from "@/hooks/use-voice-chat";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  ArrowLeft,
  User,
  Share,
  LogOut,
  Send,
  Paperclip,
  Sun,
  Moon,
  Phone,
  PhoneOff,
  Mic,
  MicOff,
  MoreVertical,
  X,
  Image as ImageIcon
} from "lucide-react";

interface Message {
  id: string;
  userId: string;
  username: string;
  content: string;
  timestamp: string;
  messageType?: "text" | "image";
}

interface TypingUser {
  userId: string;
  username: string;
}

export default function ChatPage() {
  const { linkId } = useParams();
  const [, setLocation] = useLocation();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const isMobile = useIsMobile();

  const [messages, setMessages] = useState<Message[]>([]);
  const [messageInput, setMessageInput] = useState("");
  const [userCount, setUserCount] = useState(0);
  const [typingUsers, setTypingUsers] = useState<TypingUser[]>([]);
  const [currentUserId] = useState(() => `user_${Date.now()}_${Math.random().toString(36).substring(2)}`);
  const [currentUsername] = useState(() => `User-${currentUserId.substring(5, 13)}`);
  const [onlineUsers, setOnlineUsers] = useState<Array<{ userId: string; username: string }>>([]);

  // Image sharing state
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Call user picker
  const [showCallPicker, setShowCallPicker] = useState(false);

  // Call duration timer
  const [callDuration, setCallDuration] = useState(0);
  const callTimerRef = useRef<NodeJS.Timeout | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout>();
  const incomingCallAudioRef = useRef<HTMLAudioElement | null>(null);

  // Fetch chat room data
  const { data: chatRoomData, isLoading, error } = useQuery({
    queryKey: ["/api/chat-rooms", linkId],
    enabled: !!linkId,
  });

  const chatRoomId = (chatRoomData as any)?.chatRoom?.id;

  // WebSocket connection
  const { isConnected, sendMessage } = useWebSocket({
    chatRoomId: chatRoomId || "",
    userId: currentUserId,
    username: currentUsername,
    onMessage: (data) => {
      switch (data.type) {
        case "chat_history":
          setMessages(data.messages);
          break;
        case "new_message":
          setMessages((prev) => [...prev, data.message]);
          break;
        case "user_count_update":
          setUserCount(data.count);
          break;
        case "user_typing":
          setTypingUsers((prev) => {
            const filtered = prev.filter((user) => user.userId !== data.userId);
            if (data.isTyping) {
              return [...filtered, { userId: data.userId, username: data.username }];
            }
            return filtered;
          });
          break;
        default:
          // Handle WebRTC messages
          handleWebRTCMessage(data);
          break;
      }
    },
    onOpen: () => {
      // Join the chat room
      fetch(`/api/chat-rooms/${chatRoomId}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: currentUserId, username: currentUsername }),
      });
    },
  });

  // Voice chat
  const {
    isInCall,
    isMuted,
    isRinging,
    callPartnerUsername,
    incomingOffer,
    startCall,
    answerCall,
    endCall,
    rejectCall,
    toggleMute,
    handleWebRTCMessage,
    remoteAudioRef,
  } = useVoiceChat({
    chatRoomId: chatRoomId || "",
    userId: currentUserId,
    username: currentUsername,
    sendMessage,
    onCallEnded: () => {
      toast({
        title: "Call ended",
        description: "The voice call has ended.",
      });
    },
  });

  // Call duration timer
  useEffect(() => {
    if (isInCall && !isRinging) {
      setCallDuration(0);
      callTimerRef.current = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    } else {
      if (callTimerRef.current) {
        clearInterval(callTimerRef.current);
        callTimerRef.current = null;
      }
      setCallDuration(0);
    }
    return () => {
      if (callTimerRef.current) {
        clearInterval(callTimerRef.current);
      }
    };
  }, [isInCall, isRinging]);

  const formatCallDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // Incoming call notification sound
  useEffect(() => {
    if (incomingOffer) {
      try {
        // Create a simple oscillator-based ring tone
        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        oscillator.frequency.value = 440;
        oscillator.type = "sine";
        gainNode.gain.value = 0.1;
        oscillator.start();

        // Ring pattern: on 0.5s, off 0.5s
        const ringInterval = setInterval(() => {
          gainNode.gain.value = gainNode.gain.value > 0 ? 0 : 0.1;
        }, 500);

        incomingCallAudioRef.current = { stop: () => {
          oscillator.stop();
          audioCtx.close();
          clearInterval(ringInterval);
        }} as any;
      } catch (e) {
        // Audio API not available, silently ignore
      }
    } else {
      if (incomingCallAudioRef.current) {
        try {
          (incomingCallAudioRef.current as any).stop();
        } catch (e) {}
        incomingCallAudioRef.current = null;
      }
    }
    return () => {
      if (incomingCallAudioRef.current) {
        try {
          (incomingCallAudioRef.current as any).stop();
        } catch (e) {}
      }
    };
  }, [incomingOffer]);

  // Fetch online users for calling
  useEffect(() => {
    if (!chatRoomId) return;

    const fetchOnlineUsers = async () => {
      try {
        const response = await fetch(`/api/chat-rooms/${chatRoomId}/sessions`);
        const data = await response.json();

        if (data.sessions) {
          // Filter out current user and only include online users
          const otherUsers = data.sessions.filter(
            (session: any) => session.userId !== currentUserId && session.isOnline
          );
          setOnlineUsers(otherUsers.map((s: any) => ({
            userId: s.userId,
            username: s.username
          })));
        }
      } catch (error) {
        console.error("Error fetching online users:", error);
      }
    };

    fetchOnlineUsers();

    // Refresh every 5 seconds to keep user list updated
    const interval = setInterval(fetchOnlineUsers, 5000);
    return () => clearInterval(interval);
  }, [chatRoomId, currentUserId]);

  const handleStartCall = async (targetUser?: { userId: string; username: string }) => {
    if (onlineUsers.length === 0) {
      toast({
        title: "No users available",
        description: "You need at least one other user online in the room to start a call.",
        variant: "destructive",
      });
      return;
    }

    // If only 1 user, call them directly. Otherwise show picker or use provided target.
    if (targetUser) {
      startCall(targetUser.userId, targetUser.username);
      toast({ title: "Calling...", description: `Calling ${targetUser.username}` });
      setShowCallPicker(false);
    } else if (onlineUsers.length === 1) {
      const user = onlineUsers[0];
      startCall(user.userId, user.username);
      toast({ title: "Calling...", description: `Calling ${user.username}` });
    } else {
      setShowCallPicker(true);
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Image handling
  const handleImageSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid file", description: "Please select an image file.", variant: "destructive" });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "File too large", description: "Image must be under 5MB.", variant: "destructive" });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(reader.result as string);
    };
    reader.readAsDataURL(file);

    // Reset input so same file can be selected again
    e.target.value = "";
  }, [toast]);

  const handleSendImage = useCallback(() => {
    if (!imagePreview || !isConnected) return;

    sendMessage({
      type: "chat_message",
      content: imagePreview,
      messageType: "image",
    });

    setImagePreview(null);
  }, [imagePreview, isConnected, sendMessage]);

  const handleSendMessage = () => {
    if (!messageInput.trim() || !isConnected) return;

    sendMessage({
      type: "chat_message",
      content: messageInput.trim(),
    });

    setMessageInput("");

    // Stop typing indicator
    sendMessage({
      type: "typing",
      isTyping: false,
    });
  };

  const handleTyping = () => {
    sendMessage({
      type: "typing",
      isTyping: true,
    });

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Set new timeout to stop typing indicator
    typingTimeoutRef.current = setTimeout(() => {
      sendMessage({
        type: "typing",
        isTyping: false,
      });
    }, 1000);
  };

  const handleLeaveChat = () => {
    if (confirm("Are you sure you want to leave this chat? This will end the session for you.")) {
      setLocation("/");
    }
  };

  const handleShareChat = async () => {
    const fullLink = `${window.location.origin}/chat/${linkId}`;
    try {
      await navigator.clipboard.writeText(fullLink);
      toast({
        title: "Success",
        description: "Chat link copied to clipboard!",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to copy link to clipboard.",
        variant: "destructive",
      });
    }
  };

  const toggleTheme = () => {
    setTheme(theme === "light" ? "dark" : "light");
  };

  const formatTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading chat room...</p>
        </div>
      </div>
    );
  }

  if (error || !(chatRoomData as any)?.chatRoom) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <Card className="p-8 text-center">
          <h2 className="text-xl font-semibold text-foreground mb-2">Chat Room Not Found</h2>
          <p className="text-muted-foreground mb-4">The chat room you're looking for doesn't exist or has expired.</p>
          <Button onClick={() => setLocation("/")} data-testid="button-back-home">
            Go Back Home
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="h-[100dvh] flex flex-col bg-background theme-transition">
      {/* Chat Header */}
      <div className="bg-card border-b border-border px-3 sm:px-4 py-3 flex items-center justify-between theme-transition">
        <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setLocation("/")}
            className="flex-shrink-0"
            data-testid="button-back-home"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
            <div className="w-8 h-8 bg-accent rounded-full flex items-center justify-center flex-shrink-0">
              <User className="w-4 h-4 text-accent-foreground" />
            </div>
            <div className="min-w-0">
              <h3 className="font-semibold text-foreground text-sm sm:text-base truncate">Anonymous Chat</h3>
              <p className="text-xs text-muted-foreground" data-testid="text-user-count">
                {userCount} user{userCount !== 1 ? "s" : ""} online
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-1 sm:space-x-2 flex-shrink-0">
          {isInCall ? (
            <>
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleMute}
                data-testid="button-toggle-mute"
                className={isMuted ? "text-destructive" : ""}
              >
                {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </Button>
              <Button
                variant="destructive"
                size="icon"
                onClick={() => endCall()}
                data-testid="button-end-call"
              >
                <PhoneOff className="w-4 h-4" />
              </Button>
            </>
          ) : (
            <Popover open={showCallPicker} onOpenChange={setShowCallPicker}>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleStartCall()}
                  data-testid="button-start-call"
                  disabled={userCount < 2}
                  title={userCount < 2 ? "Need at least 2 users to start a call" : "Start voice call"}
                >
                  <Phone className="w-4 h-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-56 p-2" align="end">
                <p className="text-sm font-medium text-foreground px-2 py-1 mb-1">Call user:</p>
                {onlineUsers.map((u) => (
                  <button
                    key={u.userId}
                    className="w-full text-left px-2 py-2 rounded-md text-sm text-foreground hover:bg-secondary flex items-center space-x-2"
                    onClick={() => handleStartCall(u)}
                  >
                    <div className="w-6 h-6 bg-accent/20 rounded-full flex items-center justify-center">
                      <User className="w-3 h-3 text-accent" />
                    </div>
                    <span>{u.username}</span>
                  </button>
                ))}
              </PopoverContent>
            </Popover>
          )}

          {isMobile ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon">
                  <MoreVertical className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={toggleTheme}>
                  {theme === "light" ? <Moon className="w-4 h-4 mr-2" /> : <Sun className="w-4 h-4 mr-2" />}
                  {theme === "light" ? "Dark mode" : "Light mode"}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleShareChat}>
                  <Share className="w-4 h-4 mr-2" />
                  Share link
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleLeaveChat} className="text-destructive">
                  <LogOut className="w-4 h-4 mr-2" />
                  Leave chat
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleTheme}
                data-testid="button-theme-toggle"
              >
                {theme === "light" ? (
                  <Moon className="w-4 h-4" />
                ) : (
                  <Sun className="w-4 h-4" />
                )}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleShareChat}
                data-testid="button-share-chat"
              >
                <Share className="w-4 h-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleLeaveChat}
                data-testid="button-leave-chat"
              >
                <LogOut className="w-4 h-4" />
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-hidden">
        <div className="h-full overflow-y-auto chat-scroll px-3 sm:px-4 py-4 space-y-4" data-testid="container-messages">
          {/* System Message */}
          <div className="flex justify-center">
            <div className="bg-secondary/50 text-secondary-foreground text-xs px-3 py-1 rounded-full">
              Chat started &bull; Messages will be deleted when session ends
            </div>
          </div>

          {/* Messages */}
          {messages.map((message) => {
            const isSent = message.userId === currentUserId;
            const isImage = message.messageType === "image";
            return (
              <div
                key={message.id}
                className={`flex items-start space-x-2 sm:space-x-3 fade-in ${
                  isSent ? "justify-end" : ""
                }`}
                data-testid={`message-${message.id}`}
              >
                {!isSent && (
                  <div className="w-7 h-7 sm:w-8 sm:h-8 bg-muted rounded-full flex items-center justify-center flex-shrink-0">
                    <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-muted-foreground" />
                  </div>
                )}
                <div className={`flex-1 ${isMobile ? 'max-w-[85%]' : 'max-w-xs sm:max-w-md'}`}>
                  <div
                    className={`${
                      isSent
                        ? "bg-chat-bubble-sent text-primary-foreground rounded-tr-md ml-auto"
                        : "bg-chat-bubble text-foreground rounded-tl-md"
                    } rounded-2xl px-4 py-2 theme-transition ${isImage ? 'p-2' : ''}`}
                  >
                    {isImage ? (
                      <img
                        src={message.content}
                        alt="Shared image"
                        className="rounded-lg max-w-[240px] max-h-[300px] object-cover cursor-pointer"
                        onClick={() => setLightboxImage(message.content)}
                      />
                    ) : (
                      <p className="text-sm break-words">{message.content}</p>
                    )}
                  </div>
                  <p className={`text-xs text-muted-foreground mt-1 px-2 ${isSent ? "text-right" : ""}`}>
                    {formatTime(message.timestamp)}
                  </p>
                </div>
                {isSent && (
                  <div className="w-7 h-7 sm:w-8 sm:h-8 bg-primary rounded-full flex items-center justify-center flex-shrink-0">
                    <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-primary-foreground" />
                  </div>
                )}
              </div>
            );
          })}

          {/* Typing Indicators */}
          {typingUsers.map((user) => (
            <div key={user.userId} className="flex items-start space-x-2 sm:space-x-3 fade-in">
              <div className="w-7 h-7 sm:w-8 sm:h-8 bg-muted rounded-full flex items-center justify-center flex-shrink-0">
                <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-muted-foreground" />
              </div>
              <div className="bg-chat-bubble text-foreground rounded-2xl rounded-tl-md px-4 py-2 theme-transition">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "0.1s" }}></div>
                  <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "0.2s" }}></div>
                </div>
              </div>
            </div>
          ))}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Image Preview */}
      {imagePreview && (
        <div className="bg-card border-t border-border px-4 py-3 theme-transition">
          <div className="flex items-end space-x-3">
            <div className="relative">
              <img src={imagePreview} alt="Preview" className="h-20 w-20 object-cover rounded-lg border border-border" />
              <button
                onClick={() => setImagePreview(null)}
                className="absolute -top-2 -right-2 w-5 h-5 bg-destructive text-destructive-foreground rounded-full flex items-center justify-center"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <Button onClick={handleSendImage} size="sm" className="bg-primary text-primary-foreground">
              <Send className="w-4 h-4 mr-1" />
              Send
            </Button>
          </div>
        </div>
      )}

      {/* Chat Input */}
      <div className="bg-card border-t border-border px-3 sm:px-4 py-3 sm:py-4 safe-bottom theme-transition">
        <div className="flex items-center space-x-2 sm:space-x-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleImageSelect}
          />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => fileInputRef.current?.click()}
            disabled={!isConnected}
            className="flex-shrink-0"
          >
            <Paperclip className="w-4 h-4 text-muted-foreground" />
          </Button>
          <div className="flex-1 relative">
            <Input
              value={messageInput}
              onChange={(e) => {
                setMessageInput(e.target.value);
                handleTyping();
              }}
              onKeyPress={(e) => e.key === "Enter" && handleSendMessage()}
              placeholder="Type a message..."
              className="w-full bg-input border border-border rounded-xl px-4 py-3 pr-12 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring theme-transition"
              disabled={!isConnected}
              data-testid="input-message"
            />
            <Button
              onClick={handleSendMessage}
              disabled={!messageInput.trim() || !isConnected}
              className="absolute right-2 top-1/2 transform -translate-y-1/2 p-2 hover:bg-secondary rounded-lg theme-transition"
              size="icon"
              variant="ghost"
              data-testid="button-send-message"
            >
              <Send className="w-4 h-4 text-muted-foreground" />
            </Button>
          </div>
        </div>
      </div>

      {/* Voice call status bar */}
      {isInCall && (
        <div className="fixed top-16 sm:top-20 left-1/2 transform -translate-x-1/2 bg-card border border-border rounded-lg px-3 sm:px-4 py-2 shadow-lg z-50 theme-transition">
          <div className="flex items-center space-x-2 sm:space-x-3">
            <div className="relative">
              <div className="w-2.5 h-2.5 bg-green-500 rounded-full"></div>
              <div className="absolute inset-0 w-2.5 h-2.5 bg-green-500 rounded-full animate-ping opacity-75"></div>
            </div>
            <span className="text-sm text-foreground whitespace-nowrap">
              {isRinging ? "Calling..." : (
                <>
                  <span className="hidden sm:inline">In call with </span>
                  <span className="font-medium">{callPartnerUsername || "User"}</span>
                </>
              )}
            </span>
            {!isRinging && (
              <span className="text-xs font-mono text-muted-foreground bg-secondary px-2 py-0.5 rounded">
                {formatCallDuration(callDuration)}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Hidden audio element for remote stream */}
      <audio ref={remoteAudioRef} autoPlay playsInline data-testid="audio-remote-stream" />

      {/* Image Lightbox */}
      <Dialog open={!!lightboxImage} onOpenChange={(open) => !open && setLightboxImage(null)}>
        <DialogContent className="max-w-[90vw] max-h-[90vh] p-2 sm:p-4 bg-background/95 backdrop-blur">
          {lightboxImage && (
            <img
              src={lightboxImage}
              alt="Full size"
              className="max-w-full max-h-[85vh] object-contain mx-auto rounded-lg"
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Incoming call dialog */}
      <AlertDialog open={!!incomingOffer} onOpenChange={rejectCall}>
        <AlertDialogContent data-testid="dialog-incoming-call">
          <AlertDialogHeader>
            <div className="flex flex-col items-center mb-4">
              <div className="relative">
                <div className="w-16 h-16 bg-primary/20 rounded-full flex items-center justify-center">
                  <Phone className="w-8 h-8 text-primary" />
                </div>
                <div className="absolute inset-0 w-16 h-16 bg-primary/20 rounded-full animate-pulse-ring"></div>
              </div>
            </div>
            <AlertDialogTitle className="text-center">Incoming Voice Call</AlertDialogTitle>
            <AlertDialogDescription className="text-center">
              <span className="font-semibold">{incomingOffer?.fromUsername || "A user"}</span> is calling you
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="sm:justify-center gap-3">
            <AlertDialogCancel onClick={rejectCall} data-testid="button-reject-call" className="bg-destructive/10 text-destructive hover:bg-destructive/20 border-0">
              <PhoneOff className="w-4 h-4 mr-2" />
              Decline
            </AlertDialogCancel>
            <AlertDialogAction onClick={answerCall} data-testid="button-accept-call" className="bg-green-600 hover:bg-green-700 text-white">
              <Phone className="w-4 h-4 mr-2" />
              Answer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
