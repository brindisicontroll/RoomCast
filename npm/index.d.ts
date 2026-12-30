export declare const PORT: number;

export interface Server { url: string; host: string; version: string; password: boolean }
export interface Room {
  id: string; name: string; host: string | null; os: string | null; connected: boolean;
  /** 0-100 */ volume: number; muted: boolean; /** ms */ latency: number;
}
export interface Track {
  title: string | null; artist: string | null; album: string | null; cover: string | null;
  /** seconds, 0 when unknown */ position: number; /** seconds, 0 when unknown */ duration: number;
}
export interface Group { name: string; rooms: string[] }
export interface State {
  roomcast: string; host: string; airplayName: string | null; snapcast: string | null;
  /** Set when the audio server is stopped or not answering. */
  error?: string;
  running: boolean; uptime: number; buffer: number; groups: Group[]; clients: Room[]; track: Track | null;
}

export declare class RoomCastError extends Error { status: number }

export declare function discover(options?: { port?: number; timeout?: number; hosts?: string[] }): Promise<Server[]>;

export declare class RoomCast {
  constructor(address: string, options?: { password?: string; timeout?: number });
  readonly url: string;
  hello(): Promise<{ roomcast: string; host: string; password: boolean }>;
  state(): Promise<State>;
  rooms(options?: { all?: boolean }): Promise<Room[]>;
  track(): Promise<Track | null>;
  cover(): Promise<{ data: Uint8Array; type: string | null } | null>;
  /** room: id or name */
  setVolume(room: string, volume: number): Promise<void>;
  setMuted(room: string, muted: boolean): Promise<void>;
  setLatency(room: string, ms: number): Promise<void>;
  renameRoom(room: string, name: string): Promise<void>;
  groups(): Promise<Group[]>;
  setGroup(name: string, rooms: string[]): Promise<void>;
  removeGroup(name: string): Promise<void>;
  watch(onState: (state: State) => void, options?: { interval?: number; onError?: (error: RoomCastError) => void }): () => void;
}
