import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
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
import { useTheme } from "@/components/theme-provider";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { apiRequest } from "@/lib/queryClient";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  ArrowLeft,
  MessageCircle,
  Users,
  Mail,
  Server,
  Sun,
  Moon,
  TrendingUp,
  Check,
  Eye,
  Trash2,
  Copy,
  Activity,
  Clock,
  Wifi,
  WifiOff,
  HardDrive,
  Zap,
  Search,
  AlertTriangle,
  User,
  Image as ImageIcon
} from "lucide-react";

interface AdminStats {
  activeChats: number;
  totalUsers: number;
  messagesCount: number;
}

interface ChatRoomDetail {
  id: string;
  linkId: string;
  createdAt: string;
  lastActivity: string;
  isActive: boolean;
  userCount: number;
  onlineUsers: number;
  messageCount: number;
}

interface ActivityLogEntry {
  id: string;
  type: string;
  details: Record<string, any>;
  timestamp: string;
}

interface TimelineEntry {
  hour: string;
  count: number;
}

interface UserSession {
  id: string;
  chatRoomId: string;
  userId: string;
  username: string;
  joinedAt: string;
  isOnline: boolean;
  roomLinkId?: string;
}

interface ServerInfo {
  connectedClients: number;
  uptime: number;
  memoryUsage: {
    heapUsed: number;
    heapTotal: number;
    rss: number;
  };
}

interface RoomMessage {
  id: string;
  userId: string;
  username: string;
  content: string;
  messageType: string;
  timestamp: string;
}

export default function AdminPage() {
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const queryClient = useQueryClient();

  const [viewingRoom, setViewingRoom] = useState<ChatRoomDetail | null>(null);
  const [deletingRoom, setDeletingRoom] = useState<ChatRoomDetail | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const { data: stats, isLoading: statsLoading } = useQuery<AdminStats>({
    queryKey: ["/api/admin/stats"],
    refetchInterval: 15000,
  });

  const { data: chatRoomsData, isLoading: roomsLoading } = useQuery<{ chatRooms: ChatRoomDetail[] }>({
    queryKey: ["/api/admin/chat-rooms"],
    refetchInterval: 15000,
  });

  const { data: activityData } = useQuery<{ activities: ActivityLogEntry[] }>({
    queryKey: ["/api/admin/activity-log"],
    refetchInterval: 10000,
  });

  const { data: timelineData } = useQuery<{ timeline: TimelineEntry[] }>({
    queryKey: ["/api/admin/stats/timeline"],
    refetchInterval: 30000,
  });

  const { data: usersData } = useQuery<{ users: UserSession[] }>({
    queryKey: ["/api/admin/users"],
    refetchInterval: 15000,
  });

  const { data: serverInfo } = useQuery<ServerInfo>({
    queryKey: ["/api/admin/server-info"],
    refetchInterval: 10000,
  });

  const { data: roomMessages } = useQuery<{ messages: RoomMessage[] }>({
    queryKey: ["/api/admin/chat-rooms", viewingRoom?.id, "messages"],
    enabled: !!viewingRoom,
  });

  const deleteRoomMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/admin/chat-rooms/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/chat-rooms"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
      toast({ title: "Room deleted", description: "Chat room has been deactivated." });
      setDeletingRoom(null);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete room.", variant: "destructive" });
    },
  });

  const clearInactiveMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/admin/clear-inactive");
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/chat-rooms"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
      toast({ title: "Cleared", description: `${data.cleared} inactive room(s) removed.` });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to clear inactive rooms.", variant: "destructive" });
    },
  });

  const toggleTheme = () => {
    setTheme(theme === "light" ? "dark" : "light");
  };

  const formatTimeAgo = (dateString: string) => {
    const now = new Date();
    const date = new Date(dateString);
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));

    if (diffInMinutes < 1) return "Just now";
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`;
    return `${Math.floor(diffInMinutes / 1440)}d ago`;
  };

  const formatUptime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  };

  const copyRoomLink = async (linkId: string) => {
    const fullLink = `${window.location.origin}/chat/${linkId}`;
    try {
      await navigator.clipboard.writeText(fullLink);
      toast({ title: "Copied", description: "Room link copied to clipboard." });
    } catch {
      toast({ title: "Error", description: "Failed to copy.", variant: "destructive" });
    }
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case "room_created": return <MessageCircle className="w-3.5 h-3.5 text-primary" />;
      case "user_joined":
      case "user_connected": return <User className="w-3.5 h-3.5 text-accent" />;
      case "user_disconnected": return <WifiOff className="w-3.5 h-3.5 text-muted-foreground" />;
      case "message_sent": return <Mail className="w-3.5 h-3.5 text-blue-500" />;
      case "room_deleted": return <Trash2 className="w-3.5 h-3.5 text-destructive" />;
      default: return <Activity className="w-3.5 h-3.5 text-muted-foreground" />;
    }
  };

  const getActivityLabel = (entry: ActivityLogEntry) => {
    switch (entry.type) {
      case "room_created": return `Room created (${entry.details.linkId?.substring(0, 8) || "..."})`;
      case "user_joined": return `${entry.details.username || "User"} joined a room`;
      case "user_connected": return `${entry.details.username || "User"} connected`;
      case "user_disconnected": return `${entry.details.username || "User"} disconnected`;
      case "message_sent": return `${entry.details.username || "User"} sent a ${entry.details.messageType === "image" ? "image" : "message"}`;
      case "room_deleted": return `Room deactivated`;
      case "inactive_rooms_cleared": return `${entry.details.count} inactive rooms cleared`;
      default: return entry.type;
    }
  };

  const filteredRooms = chatRoomsData?.chatRooms?.filter(room =>
    !searchQuery || room.linkId.toLowerCase().includes(searchQuery.toLowerCase())
  ) || [];

  return (
    <div className="min-h-screen bg-background theme-transition">
      {/* Navigation */}
      <nav className="bg-card border-b border-border theme-transition sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-14 sm:h-16">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <MessageCircle className="w-4 h-4 text-primary-foreground" />
              </div>
              <h1 className="text-lg sm:text-xl font-bold text-foreground">ChatLink Admin</h1>
            </div>

            <div className="flex items-center space-x-2 sm:space-x-4">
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
              <Link href="/">
                <Button variant="outline" size={isMobile ? "sm" : "default"} data-testid="button-back-home">
                  <ArrowLeft className="w-4 h-4 mr-1 sm:mr-2" />
                  <span className="hidden sm:inline">Back to Home</span>
                  <span className="sm:hidden">Home</span>
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 py-4 sm:py-8">
        <div className="mb-6 sm:mb-8">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground">Admin Dashboard</h2>
          <p className="text-muted-foreground mt-1 text-sm sm:text-base">Monitor active chat sessions and system status</p>
        </div>

        <Tabs defaultValue="overview" className="space-y-4 sm:space-y-6">
          <TabsList className="w-full sm:w-auto grid grid-cols-4 sm:inline-flex">
            <TabsTrigger value="overview" className="text-xs sm:text-sm">Overview</TabsTrigger>
            <TabsTrigger value="rooms" className="text-xs sm:text-sm">Rooms</TabsTrigger>
            <TabsTrigger value="users" className="text-xs sm:text-sm">Users</TabsTrigger>
            <TabsTrigger value="settings" className="text-xs sm:text-sm">Settings</TabsTrigger>
          </TabsList>

          {/* ===== TAB 1: OVERVIEW ===== */}
          <TabsContent value="overview" className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-6">
              <Card className="theme-transition">
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs sm:text-sm font-medium text-muted-foreground">Active Chats</p>
                      <p className="text-xl sm:text-2xl font-bold text-foreground" data-testid="stat-active-chats">
                        {statsLoading ? "..." : stats?.activeChats || 0}
                      </p>
                    </div>
                    <div className="w-10 h-10 sm:w-12 sm:h-12 bg-primary/10 rounded-lg flex items-center justify-center">
                      <MessageCircle className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
                    </div>
                  </div>
                  <p className="text-xs text-accent mt-2 flex items-center">
                    <TrendingUp className="w-3 h-3 mr-1" />
                    Live
                  </p>
                </CardContent>
              </Card>

              <Card className="theme-transition">
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs sm:text-sm font-medium text-muted-foreground">Total Users</p>
                      <p className="text-xl sm:text-2xl font-bold text-foreground" data-testid="stat-total-users">
                        {statsLoading ? "..." : stats?.totalUsers || 0}
                      </p>
                    </div>
                    <div className="w-10 h-10 sm:w-12 sm:h-12 bg-accent/10 rounded-lg flex items-center justify-center">
                      <Users className="w-5 h-5 sm:w-6 sm:h-6 text-accent" />
                    </div>
                  </div>
                  <p className="text-xs text-accent mt-2 flex items-center">
                    <TrendingUp className="w-3 h-3 mr-1" />
                    All time
                  </p>
                </CardContent>
              </Card>

              <Card className="theme-transition">
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs sm:text-sm font-medium text-muted-foreground">Messages Today</p>
                      <p className="text-xl sm:text-2xl font-bold text-foreground" data-testid="stat-messages-count">
                        {statsLoading ? "..." : stats?.messagesCount || 0}
                      </p>
                    </div>
                    <div className="w-10 h-10 sm:w-12 sm:h-12 bg-secondary/50 rounded-lg flex items-center justify-center">
                      <Mail className="w-5 h-5 sm:w-6 sm:h-6 text-secondary-foreground" />
                    </div>
                  </div>
                  <p className="text-xs text-accent mt-2 flex items-center">
                    <TrendingUp className="w-3 h-3 mr-1" />
                    Today
                  </p>
                </CardContent>
              </Card>

              <Card className="theme-transition">
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs sm:text-sm font-medium text-muted-foreground">Connected</p>
                      <p className="text-xl sm:text-2xl font-bold text-foreground">
                        {serverInfo?.connectedClients ?? 0}
                      </p>
                    </div>
                    <div className="w-10 h-10 sm:w-12 sm:h-12 bg-accent/10 rounded-lg flex items-center justify-center">
                      <Wifi className="w-5 h-5 sm:w-6 sm:h-6 text-accent" />
                    </div>
                  </div>
                  <p className="text-xs text-accent mt-2 flex items-center">
                    <Check className="w-3 h-3 mr-1" />
                    WebSocket clients
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Activity Chart */}
            <Card className="theme-transition">
              <CardHeader className="pb-2">
                <CardTitle className="text-base sm:text-lg font-semibold text-foreground">Messages (Last 24h)</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-48 sm:h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={timelineData?.timeline || []} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                      <XAxis
                        dataKey="hour"
                        tick={{ fontSize: 10 }}
                        className="fill-muted-foreground"
                        interval={isMobile ? 5 : 2}
                      />
                      <YAxis tick={{ fontSize: 10 }} className="fill-muted-foreground" allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px',
                          color: 'hsl(var(--foreground))',
                          fontSize: '12px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="count"
                        stroke="hsl(235 51% 65%)"
                        fill="hsl(235 51% 65% / 0.2)"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Recent Activity */}
            <Card className="theme-transition">
              <CardHeader className="pb-2">
                <CardTitle className="text-base sm:text-lg font-semibold text-foreground flex items-center">
                  <Activity className="w-4 h-4 mr-2" />
                  Recent Activity
                </CardTitle>
              </CardHeader>
              <CardContent>
                {!activityData?.activities?.length ? (
                  <p className="text-sm text-muted-foreground py-4 text-center">No recent activity</p>
                ) : (
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {activityData.activities.slice(0, 20).map((entry) => (
                      <div key={entry.id} className="flex items-center space-x-3 py-2 px-2 rounded-lg hover:bg-secondary/30">
                        <div className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center flex-shrink-0">
                          {getActivityIcon(entry.type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-foreground truncate">{getActivityLabel(entry)}</p>
                        </div>
                        <span className="text-xs text-muted-foreground flex-shrink-0">
                          {formatTimeAgo(entry.timestamp)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ===== TAB 2: CHAT ROOMS ===== */}
          <TabsContent value="rooms" className="space-y-4">
            {/* Search */}
            <div className="flex items-center space-x-2">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search rooms by ID..."
                  className="w-full bg-input border border-border rounded-lg pl-9 pr-4 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            </div>

            {roomsLoading ? (
              <div className="p-8 text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                <p className="text-muted-foreground">Loading chat sessions...</p>
              </div>
            ) : filteredRooms.length === 0 ? (
              <Card className="theme-transition">
                <CardContent className="py-8 text-center">
                  <p className="text-muted-foreground">No active chat sessions</p>
                </CardContent>
              </Card>
            ) : isMobile ? (
              /* Mobile Card Layout */
              <div className="space-y-3">
                {filteredRooms.map((chat) => (
                  <Card key={chat.id} className="theme-transition">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between mb-3">
                        <code className="text-sm bg-secondary text-secondary-foreground px-2 py-1 rounded">
                          {chat.linkId.substring(0, 12)}...
                        </code>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-accent/10 text-accent">
                          <div className="w-1.5 h-1.5 bg-accent rounded-full mr-1"></div>
                          Active
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center mb-3">
                        <div>
                          <p className="text-lg font-semibold text-foreground">{chat.onlineUsers}</p>
                          <p className="text-xs text-muted-foreground">Online</p>
                        </div>
                        <div>
                          <p className="text-lg font-semibold text-foreground">{chat.messageCount}</p>
                          <p className="text-xs text-muted-foreground">Messages</p>
                        </div>
                        <div>
                          <p className="text-sm font-medium text-foreground">{formatTimeAgo(chat.createdAt)}</p>
                          <p className="text-xs text-muted-foreground">Started</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Button variant="outline" size="sm" className="flex-1" onClick={() => setViewingRoom(chat)}>
                          <Eye className="w-3.5 h-3.5 mr-1" /> View
                        </Button>
                        <Button variant="outline" size="sm" className="flex-1" onClick={() => copyRoomLink(chat.linkId)}>
                          <Copy className="w-3.5 h-3.5 mr-1" /> Copy
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setDeletingRoom(chat)} className="text-destructive hover:text-destructive">
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              /* Desktop Table Layout */
              <Card className="theme-transition overflow-hidden">
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-secondary/50">
                        <tr>
                          <th className="text-left py-3 px-6 text-sm font-medium text-secondary-foreground">Chat ID</th>
                          <th className="text-left py-3 px-6 text-sm font-medium text-secondary-foreground">Users</th>
                          <th className="text-left py-3 px-6 text-sm font-medium text-secondary-foreground">Messages</th>
                          <th className="text-left py-3 px-6 text-sm font-medium text-secondary-foreground">Started</th>
                          <th className="text-left py-3 px-6 text-sm font-medium text-secondary-foreground">Status</th>
                          <th className="text-left py-3 px-6 text-sm font-medium text-secondary-foreground">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {filteredRooms.map((chat) => (
                          <tr
                            key={chat.id}
                            className="hover:bg-secondary/30 theme-transition"
                            data-testid={`chat-row-${chat.linkId}`}
                          >
                            <td className="py-4 px-6">
                              <code className="text-sm bg-secondary text-secondary-foreground px-2 py-1 rounded">
                                {chat.linkId}
                              </code>
                            </td>
                            <td className="py-4 px-6">
                              <div className="flex items-center space-x-2">
                                <div className="flex -space-x-1">
                                  {Array.from({ length: Math.min(chat.onlineUsers, 3) }).map((_, i) => (
                                    <div
                                      key={i}
                                      className="w-6 h-6 bg-primary rounded-full border-2 border-background"
                                    />
                                  ))}
                                  {chat.onlineUsers > 3 && (
                                    <div className="w-6 h-6 bg-muted rounded-full border-2 border-background flex items-center justify-center">
                                      <span className="text-xs text-muted-foreground">
                                        +{chat.onlineUsers - 3}
                                      </span>
                                    </div>
                                  )}
                                </div>
                                <span className="text-sm text-foreground">
                                  {chat.onlineUsers} online
                                </span>
                              </div>
                            </td>
                            <td className="py-4 px-6">
                              <span className="text-sm text-foreground">{chat.messageCount}</span>
                            </td>
                            <td className="py-4 px-6">
                              <span className="text-sm text-muted-foreground">
                                {formatTimeAgo(chat.createdAt)}
                              </span>
                            </td>
                            <td className="py-4 px-6">
                              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-accent/10 text-accent">
                                <div className="w-1.5 h-1.5 bg-accent rounded-full mr-1"></div>
                                Active
                              </span>
                            </td>
                            <td className="py-4 px-6">
                              <div className="flex items-center space-x-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="text-muted-foreground hover:text-foreground"
                                  onClick={() => setViewingRoom(chat)}
                                  data-testid={`button-view-chat-${chat.linkId}`}
                                >
                                  <Eye className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="text-muted-foreground hover:text-foreground"
                                  onClick={() => copyRoomLink(chat.linkId)}
                                >
                                  <Copy className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="text-muted-foreground hover:text-destructive"
                                  onClick={() => setDeletingRoom(chat)}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* ===== TAB 3: USERS ===== */}
          <TabsContent value="users" className="space-y-4">
            {!usersData?.users?.length ? (
              <Card className="theme-transition">
                <CardContent className="py-8 text-center">
                  <Users className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-muted-foreground">No user sessions yet</p>
                </CardContent>
              </Card>
            ) : (
              <div className={isMobile ? "space-y-3" : "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"}>
                {usersData.users.map((user) => (
                  <Card key={user.id} className="theme-transition">
                    <CardContent className="p-4">
                      <div className="flex items-center space-x-3">
                        <div className="relative">
                          <div className="w-10 h-10 bg-secondary rounded-full flex items-center justify-center">
                            <User className="w-5 h-5 text-secondary-foreground" />
                          </div>
                          <div className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-card ${user.isOnline ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">{user.username}</p>
                          <p className="text-xs text-muted-foreground">
                            Room: {user.roomLinkId ? user.roomLinkId.substring(0, 8) + "..." : user.chatRoomId.substring(0, 8) + "..."}
                          </p>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${user.isOnline ? 'bg-green-500/10 text-green-600' : 'bg-gray-500/10 text-gray-500'}`}>
                            {user.isOnline ? 'Online' : 'Offline'}
                          </span>
                          <p className="text-xs text-muted-foreground mt-1">
                            {formatTimeAgo(user.joinedAt)}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* ===== TAB 4: SETTINGS ===== */}
          <TabsContent value="settings" className="space-y-4">
            {/* Server Info */}
            <Card className="theme-transition">
              <CardHeader>
                <CardTitle className="text-base sm:text-lg flex items-center">
                  <Server className="w-4 h-4 mr-2" />
                  Server Information
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex items-center space-x-3 p-3 bg-secondary/30 rounded-lg">
                    <Clock className="w-5 h-5 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Uptime</p>
                      <p className="text-sm font-semibold text-foreground">
                        {serverInfo ? formatUptime(serverInfo.uptime) : "..."}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-3 p-3 bg-secondary/30 rounded-lg">
                    <Wifi className="w-5 h-5 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Connected Clients</p>
                      <p className="text-sm font-semibold text-foreground">
                        {serverInfo?.connectedClients ?? 0}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-3 p-3 bg-secondary/30 rounded-lg">
                    <HardDrive className="w-5 h-5 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Memory (Heap)</p>
                      <p className="text-sm font-semibold text-foreground">
                        {serverInfo ? `${serverInfo.memoryUsage.heapUsed}MB / ${serverInfo.memoryUsage.heapTotal}MB` : "..."}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-3 p-3 bg-secondary/30 rounded-lg">
                    <Zap className="w-5 h-5 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">RSS Memory</p>
                      <p className="text-sm font-semibold text-foreground">
                        {serverInfo ? `${serverInfo.memoryUsage.rss}MB` : "..."}
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* System Status */}
            <Card className="theme-transition">
              <CardHeader>
                <CardTitle className="text-base sm:text-lg flex items-center">
                  <Activity className="w-4 h-4 mr-2" />
                  System Status
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between p-3 bg-secondary/30 rounded-lg">
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                    <span className="text-sm text-foreground">WebSocket Server</span>
                  </div>
                  <span className="text-xs text-accent font-medium">Operational</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-secondary/30 rounded-lg">
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                    <span className="text-sm text-foreground">HTTP Server</span>
                  </div>
                  <span className="text-xs text-accent font-medium">Operational</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-secondary/30 rounded-lg">
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                    <span className="text-sm text-foreground">In-Memory Storage</span>
                  </div>
                  <span className="text-xs text-accent font-medium">Operational</span>
                </div>
              </CardContent>
            </Card>

            {/* Actions */}
            <Card className="theme-transition">
              <CardHeader>
                <CardTitle className="text-base sm:text-lg flex items-center">
                  <AlertTriangle className="w-4 h-4 mr-2" />
                  Actions
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 bg-secondary/30 rounded-lg">
                    <div>
                      <p className="text-sm font-medium text-foreground">Clear Inactive Rooms</p>
                      <p className="text-xs text-muted-foreground">Remove rooms with no online users</p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => clearInactiveMutation.mutate()}
                      disabled={clearInactiveMutation.isPending}
                    >
                      {clearInactiveMutation.isPending ? "Clearing..." : "Clear"}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Room Detail Dialog */}
      <Dialog open={!!viewingRoom} onOpenChange={(open) => !open && setViewingRoom(null)}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Room Details</DialogTitle>
            <DialogDescription>
              Room ID: <code className="bg-secondary px-1 rounded text-xs">{viewingRoom?.linkId}</code>
            </DialogDescription>
          </DialogHeader>
          {viewingRoom && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="bg-secondary/30 rounded-lg p-3">
                  <p className="text-lg font-bold text-foreground">{viewingRoom.onlineUsers}</p>
                  <p className="text-xs text-muted-foreground">Online</p>
                </div>
                <div className="bg-secondary/30 rounded-lg p-3">
                  <p className="text-lg font-bold text-foreground">{viewingRoom.userCount}</p>
                  <p className="text-xs text-muted-foreground">Total Users</p>
                </div>
                <div className="bg-secondary/30 rounded-lg p-3">
                  <p className="text-lg font-bold text-foreground">{viewingRoom.messageCount}</p>
                  <p className="text-xs text-muted-foreground">Messages</p>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-medium text-foreground mb-2">Recent Messages</h4>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {!roomMessages?.messages?.length ? (
                    <p className="text-sm text-muted-foreground text-center py-4">No messages yet</p>
                  ) : (
                    roomMessages.messages.slice(-20).map((msg) => (
                      <div key={msg.id} className="bg-secondary/30 rounded-lg px-3 py-2">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-medium text-foreground">{msg.username}</span>
                          <span className="text-xs text-muted-foreground">{formatTimeAgo(msg.timestamp)}</span>
                        </div>
                        {msg.messageType === "image" ? (
                          <div className="flex items-center space-x-1 text-xs text-muted-foreground">
                            <ImageIcon className="w-3 h-3" />
                            <span>[Image]</span>
                          </div>
                        ) : (
                          <p className="text-sm text-foreground break-words">{msg.content}</p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deletingRoom} onOpenChange={(open) => !open && setDeletingRoom(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Chat Room</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to deactivate room <code className="bg-secondary px-1 rounded">{deletingRoom?.linkId.substring(0, 12)}</code>? This will prevent new users from joining.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingRoom && deleteRoomMutation.mutate(deletingRoom.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
