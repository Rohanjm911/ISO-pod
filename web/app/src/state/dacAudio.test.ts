// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applySinkToTargets,
  BLUETOOTH_CONNECT_JOKES,
  BLUETOOTH_DISCONNECT_JOKES,
  cleanAudioDeviceLabel,
  DAC_CONNECT_JOKES,
  DAC_DISCONNECT_JOKES,
  inferBluetoothProfile,
  isLikelyBluetoothDevice,
  isLikelyDacDevice,
  isWebUsbAudioDevice,
  pickBluetoothJoke,
  pickDacJoke,
  pickPreferredBluetoothDevice,
  playAudioDeviceChime,
  setStartupSplashActive,
  useDacAudio,
} from './dacAudio';

describe('dacAudio', () => {
  const originalMediaDevices = navigator.mediaDevices;
  const originalAudioContext = window.AudioContext;

  beforeEach(() => {
    localStorage.clear();
    useDacAudio.getState().dismissDacToast();
    useDacAudio.setState({
      sinkId: 'default',
      dacDirectMode: false,
      lockUnityVolume: false,
      autoSwitchToDac: true,
      bluetoothControlsEnabled: true,
      preferredSampleRate: 'native',
      devices: [],
      activeSampleRateHz: null,
      activeDeviceLabel: 'System Default',
      usbHardwareLabel: null,
      bluetoothHardwareLabel: null,
      bluetoothBatteryPct: null,
      dacConnectedToast: null,
    });
  });

  afterEach(() => {
    setStartupSplashActive(false);
    useDacAudio.getState().dismissDacToast();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: originalMediaDevices,
    });
    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      value: originalAudioContext,
    });
  });

  it('detects wide range of USB dongles, desktop DACs, and studio interfaces', () => {
    expect(isLikelyDacDevice('FiiO K3 USB Audio DAC')).toBe(true);
    expect(isLikelyDacDevice('iFi (by AMR) HD USB Audio')).toBe(true);
    expect(isLikelyDacDevice('Topping E30 II (USB Audio)')).toBe(true);
    expect(isLikelyDacDevice('Moondrop Dawn Pro CS43131')).toBe(true);
    expect(isLikelyDacDevice('CX31993 USB-C Audio Dongle')).toBe(true);
    expect(isLikelyDacDevice('Focusrite Scarlett 2i2')).toBe(true);
    expect(isLikelyDacDevice('Chord Mojo 2')).toBe(true);
    expect(isLikelyDacDevice('S/PDIF Optical Output')).toBe(true);
    expect(isLikelyDacDevice('Realtek(R) Audio Speakers')).toBe(false);
    expect(isLikelyDacDevice('MacBook Pro Speakers')).toBe(false);
  });

  it('routes HTMLAudioElement and AudioContext via setSinkId when supported', async () => {
    const elSink = vi.fn().mockResolvedValue(undefined);
    const ctxSink = vi.fn().mockResolvedValue(undefined);
    const fakeEl = { setSinkId: elSink, currentSrc: 'https://example.com/audio.mp3', readyState: 2 } as unknown as HTMLAudioElement;
    const fakeCtx = { setSinkId: ctxSink } as unknown as AudioContext;

    const res = await applySinkToTargets('dac-usb-1', [fakeEl], fakeCtx);
    expect(res.applied).toBe(true);
    expect(res.error).toBeNull();
    expect(elSink).toHaveBeenCalledWith('dac-usb-1');
    expect(ctxSink).toHaveBeenCalledWith('dac-usb-1');

    await applySinkToTargets('default', [fakeEl], fakeCtx);
    expect(elSink).toHaveBeenCalledWith('');
    expect(ctxSink).toHaveBeenCalledWith('');
  });

  it('ignores idle HTMLAudioElement and AbortError when AudioContext routes cleanly', async () => {
    const idleSink = vi.fn().mockRejectedValue(new DOMException('The operation could not be performed and was aborted', 'AbortError'));
    const ctxSink = vi.fn().mockResolvedValue(undefined);
    const idleEl = { setSinkId: idleSink, currentSrc: '', src: '', readyState: 0 } as unknown as HTMLAudioElement;
    const fakeCtx = { setSinkId: ctxSink } as unknown as AudioContext;

    const res = await applySinkToTargets('ab13x-dac', [idleEl], fakeCtx);
    expect(res.applied).toBe(true);
    expect(res.error).toBeNull();
    expect(idleSink).not.toHaveBeenCalled();
    expect(ctxSink).toHaveBeenCalledWith('ab13x-dac');
  });

  it('persists DAC direct mode, unity volume lock, auto-switch, and sample rate', () => {
    const store = useDacAudio.getState();
    store.setDacDirectMode(true);
    store.setLockUnityVolume(true);
    store.setAutoSwitchToDac(false);
    store.setPreferredSampleRate(192000);

    const next = useDacAudio.getState();
    expect(next.dacDirectMode).toBe(true);
    expect(next.lockUnityVolume).toBe(true);
    expect(next.autoSwitchToDac).toBe(false);
    expect(next.preferredSampleRate).toBe(192000);
  });

  it('recognizes WebUSB DACs across phones, tablets, and computers via vendor ID or audio class', () => {
    expect(isWebUsbAudioDevice({ vendorId: 0x0572, productId: 0x1b01 })).toBe(true); // AB13X
    expect(isWebUsbAudioDevice({ vendorId: 0x05ac, productId: 0x110a })).toBe(true); // Apple USB-C
    expect(isWebUsbAudioDevice({ vendorId: 0x2972, productId: 0x0047 })).toBe(true); // FiiO
    expect(
      isWebUsbAudioDevice({
        vendorId: 0x9999,
        productId: 0x0001,
        configurations: [{ interfaces: [{ alternates: [{ interfaceClass: 1 }] }] }],
      }),
    ).toBe(true); // Generic USB Audio Class 1
    expect(isWebUsbAudioDevice({ vendorId: 0x046d, productId: 0xc52b, productName: 'USB Mouse' })).toBe(false);
  });

  it('detects Bluetooth headsets, earbuds, and speakers and formats details cleanly', () => {
    expect(isLikelyBluetoothDevice('AirPods Pro')).toBe(true);
    expect(isLikelyBluetoothDevice('Sony WH-1000XM5 Stereo')).toBe(true);
    expect(isLikelyBluetoothDevice('boAt Rockerz 255 Bluetooth')).toBe(true);
    expect(isLikelyBluetoothDevice('JBL Flip 6 Wireless')).toBe(true);
    expect(isLikelyBluetoothDevice('MacBook Pro Speakers')).toBe(false);
    expect(cleanAudioDeviceLabel('Default - Sony WH-1000XM5 Stereo')).toBe('Sony WH-1000XM5 Stereo');
    expect(inferBluetoothProfile('Sony WH-1000XM5 Hands-Free')).toBe('Hands-Free (HFP)');
    expect(inferBluetoothProfile('AirPods Pro')).toBe('Stereo A2DP • AVRCP');
  });

  it('picks random non-repeating connect and disconnect jokes for DAC events', () => {
    const c1 = pickDacJoke('connect');
    const c2 = pickDacJoke('connect');
    expect(DAC_CONNECT_JOKES).toContain(c1);
    expect(DAC_CONNECT_JOKES).toContain(c2);
    expect(c1).not.toBe(c2);

    const d1 = pickDacJoke('disconnect');
    const d2 = pickDacJoke('disconnect');
    expect(DAC_DISCONNECT_JOKES).toContain(d1);
    expect(DAC_DISCONNECT_JOKES).toContain(d2);
    expect(d1).not.toBe(d2);
  });

  it('picks random non-repeating connect and disconnect jokes for Bluetooth events', () => {
    const c1 = pickBluetoothJoke('connect');
    const c2 = pickBluetoothJoke('connect');
    expect(BLUETOOTH_CONNECT_JOKES).toContain(c1);
    expect(BLUETOOTH_CONNECT_JOKES).toContain(c2);
    expect(c1).not.toBe(c2);

    const d1 = pickBluetoothJoke('disconnect');
    const d2 = pickBluetoothJoke('disconnect');
    expect(BLUETOOTH_DISCONNECT_JOKES).toContain(d1);
    expect(BLUETOOTH_DISCONNECT_JOKES).toContain(d2);
    expect(d1).not.toBe(d2);
  });

  it('shows Bluetooth connect and disconnect joke toasts across multi-device and default-only browsers', async () => {
    const enumerateDevices = vi.fn<() => Promise<Array<Partial<MediaDeviceInfo>>>>();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { enumerateDevices },
    });

    // Initial speakers only
    enumerateDevices.mockResolvedValueOnce([
      { kind: 'audiooutput', deviceId: 'default', label: 'MacBook Pro Speakers' },
    ]);
    await useDacAudio.getState().refreshDevices(false, false);
    expect(useDacAudio.getState().dacConnectedToast).toBeNull();

    // Hotplug Bluetooth headset (Stereo + Hands-Free) -> prefers Stereo & picks connect joke
    enumerateDevices.mockResolvedValueOnce([
      { kind: 'audiooutput', deviceId: 'default', label: 'Default - Sony WH-1000XM5 Stereo' },
      { kind: 'audiooutput', deviceId: 'bt-hfp', label: 'Sony WH-1000XM5 Hands-Free' },
      { kind: 'audiooutput', deviceId: 'bt-1', label: 'Sony WH-1000XM5 Stereo' },
    ]);
    await useDacAudio.getState().refreshDevices(false, true);
    let toast = useDacAudio.getState().dacConnectedToast;
    expect(toast?.kind).toBe('bluetooth');
    expect(toast?.label).toBe('Sony WH-1000XM5 Stereo');
    expect(BLUETOOTH_CONNECT_JOKES).toContain(toast?.detail);

    // Dropping auxiliary Hands-Free while Stereo remains must not fire disconnect toast
    useDacAudio.getState().dismissDacToast();
    enumerateDevices.mockResolvedValueOnce([
      { kind: 'audiooutput', deviceId: 'default', label: 'Default - Sony WH-1000XM5 Stereo' },
      { kind: 'audiooutput', deviceId: 'bt-1', label: 'Sony WH-1000XM5 Stereo' },
    ]);
    await useDacAudio.getState().refreshDevices(false, true);
    expect(useDacAudio.getState().dacConnectedToast).toBeNull();

    // Full Bluetooth disconnect -> fires disconnect toast with joke
    enumerateDevices.mockResolvedValueOnce([
      { kind: 'audiooutput', deviceId: 'default', label: 'MacBook Pro Speakers' },
    ]);
    await useDacAudio.getState().refreshDevices(false, true);
    toast = useDacAudio.getState().dacConnectedToast;
    expect(toast?.kind).toBe('bluetooth-disconnected');
    expect(toast?.label).toBe('Sony WH-1000XM5 Stereo');
    expect(BLUETOOTH_DISCONNECT_JOKES).toContain(toast?.detail);

    // Default-only mobile/browser label switch (iPhone Speaker -> AirPods Pro -> iPhone Speaker)
    useDacAudio.getState().dismissDacToast();
    enumerateDevices.mockResolvedValueOnce([
      { kind: 'audiooutput', deviceId: 'default', label: 'AirPods Pro' },
    ]);
    await useDacAudio.getState().refreshDevices(false, true);
    toast = useDacAudio.getState().dacConnectedToast;
    expect(toast?.kind).toBe('bluetooth');
    expect(toast?.label).toBe('AirPods Pro');
    expect(BLUETOOTH_CONNECT_JOKES).toContain(toast?.detail);

    useDacAudio.getState().dismissDacToast();
    enumerateDevices.mockResolvedValueOnce([
      { kind: 'audiooutput', deviceId: 'default', label: 'iPhone Speaker' },
    ]);
    await useDacAudio.getState().refreshDevices(false, true);
    toast = useDacAudio.getState().dacConnectedToast;
    expect(toast?.kind).toBe('bluetooth-disconnected');
    expect(toast?.label).toBe('AirPods Pro');
    expect(BLUETOOTH_DISCONNECT_JOKES).toContain(toast?.detail);
  });

  it('cycles randomly across all funny and sarcastic jokes via shuffle bag without immediate repeats', () => {
    const drawAllWithoutRepeat = (pool: readonly string[], draw: () => string) => {
      const seen = new Set<string>();
      let prev = '';
      for (let i = 0; i < pool.length * 2 + 3; i++) {
        const joke = draw();
        expect(pool).toContain(joke);
        expect(joke).not.toBe(prev);
        seen.add(joke);
        prev = joke;
      }
      expect(seen.size).toBe(pool.length);
    };

    drawAllWithoutRepeat(DAC_CONNECT_JOKES, () => pickDacJoke('connect'));
    drawAllWithoutRepeat(DAC_DISCONNECT_JOKES, () => pickDacJoke('disconnect'));
    drawAllWithoutRepeat(BLUETOOTH_CONNECT_JOKES, () => pickBluetoothJoke('connect'));
    drawAllWithoutRepeat(BLUETOOTH_DISCONNECT_JOKES, () => pickBluetoothJoke('disconnect'));
  });

  it('plays ascending connect chimes and descending disconnect chimes for DAC and Bluetooth', () => {
    const playedFreqs: number[] = [];
    const FakeAudioContext = vi.fn().mockImplementation(function (this: Record<string, unknown>) {
      this.state = 'running';
      this.currentTime = 0;
      this.destination = {};
      this.close = vi.fn().mockResolvedValue(undefined);
      this.createOscillator = vi.fn(() => {
        const freq = {
          setValueAtTime: vi.fn((val: number) => {
            playedFreqs.push(val);
          }),
        };
        return {
          type: 'sine',
          frequency: freq,
          connect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
        };
      });
      this.createGain = vi.fn(() => ({
        gain: {
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
      }));
    });
    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      value: FakeAudioContext,
    });

    playAudioDeviceChime('dac');
    expect(playedFreqs.length).toBeGreaterThanOrEqual(3);
    expect(playedFreqs[playedFreqs.length - 1]).toBeGreaterThan(playedFreqs[0]!);

    playedFreqs.length = 0;
    playAudioDeviceChime('dac-disconnected');
    expect(playedFreqs.length).toBeGreaterThanOrEqual(3);
    expect(playedFreqs[playedFreqs.length - 1]).toBeLessThan(playedFreqs[0]!);

    playedFreqs.length = 0;
    playAudioDeviceChime('bluetooth');
    expect(playedFreqs.length).toBeGreaterThanOrEqual(3);
    expect(playedFreqs[playedFreqs.length - 1]).toBeGreaterThan(playedFreqs[0]!);

    playedFreqs.length = 0;
    playAudioDeviceChime('bluetooth-disconnected');
    expect(playedFreqs.length).toBeGreaterThanOrEqual(3);
    expect(playedFreqs[playedFreqs.length - 1]).toBeLessThan(playedFreqs[0]!);

    playedFreqs.length = 0;
    playAudioDeviceChime('system');
    expect(playedFreqs.length).toBe(0);
  });

  it('matches Windows sibling Bluetooth endpoints (e.g. Geonix Rovio R16) and suppresses idle telephony noise', async () => {
    const enumerateDevices = vi.fn<() => Promise<Array<Partial<MediaDeviceInfo>>>>();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { enumerateDevices },
    });

    // Built-in speakers + idle Phone Link HFP device must not trigger false BT popup
    enumerateDevices.mockResolvedValueOnce([
      { kind: 'audiooutput', deviceId: 'default', label: 'Default - Speakers (Realtek(R) Audio)' },
      { kind: 'audiooutput', deviceId: 'spk', label: 'Speakers (Realtek(R) Audio)' },
      { kind: 'audiooutput', deviceId: 'cmf-hfp', label: 'Speakers (CMF by Nothing Phone 1 Hands-Free HF Audio)' },
    ]);
    await useDacAudio.getState().refreshDevices(false, false);
    expect(useDacAudio.getState().dacConnectedToast).toBeNull();

    // Connect Geonix Rovio R16 (even though "Headphones (Geonix Rovio R16)" lacks "Bluetooth"/"Stereo")
    enumerateDevices.mockResolvedValueOnce([
      { kind: 'audiooutput', deviceId: 'default', label: 'Default - Headphones (Geonix Rovio R16)' },
      { kind: 'audiooutput', deviceId: 'spk', label: 'Speakers (Realtek(R) Audio)' },
      { kind: 'audiooutput', deviceId: 'cmf-hfp', label: 'Speakers (CMF by Nothing Phone 1 Hands-Free HF Audio)' },
      { kind: 'audiooutput', deviceId: 'geo-hfp', label: 'Headset (Geonix Rovio R16 Hands-Free)' },
      { kind: 'audiooutput', deviceId: 'geo-a2dp', label: 'Headphones (Geonix Rovio R16)' },
    ]);
    const list = await useDacAudio.getState().refreshDevices(false, true);
    const geo = list.find((d) => d.deviceId === 'geo-a2dp');
    const realtek = list.find((d) => d.deviceId === 'spk');
    expect(geo?.isLikelyBluetooth).toBe(true);
    expect(realtek?.isLikelyBluetooth).toBe(false);
    expect(pickPreferredBluetoothDevice(list, 'default')?.label).toContain('Geonix Rovio R16');

    let toast = useDacAudio.getState().dacConnectedToast;
    expect(toast?.kind).toBe('bluetooth');
    expect(toast?.label).toBe('Headphones (Geonix Rovio R16)');
    expect(BLUETOOTH_CONNECT_JOKES).toContain(toast?.detail);

    // Disconnect Geonix Rovio R16 even while idle CMF HFP remains listed
    useDacAudio.getState().dismissDacToast();
    enumerateDevices.mockResolvedValueOnce([
      { kind: 'audiooutput', deviceId: 'default', label: 'Default - Speakers (Realtek(R) Audio)' },
      { kind: 'audiooutput', deviceId: 'spk', label: 'Speakers (Realtek(R) Audio)' },
      { kind: 'audiooutput', deviceId: 'cmf-hfp', label: 'Speakers (CMF by Nothing Phone 1 Hands-Free HF Audio)' },
    ]);
    await useDacAudio.getState().refreshDevices(false, true);
    toast = useDacAudio.getState().dacConnectedToast;
    expect(toast?.kind).toBe('bluetooth-disconnected');
    expect(toast?.label).toBe('Headphones (Geonix Rovio R16)');
    expect(BLUETOOTH_DISCONNECT_JOKES).toContain(toast?.detail);
  });

  it('defers boot Bluetooth toast until StartupScreen splash finishes', async () => {
    const enumerateDevices = vi.fn<() => Promise<Array<Partial<MediaDeviceInfo>>>>().mockResolvedValueOnce([
      { kind: 'audiooutput', deviceId: 'default', label: 'Default - Headphones (Geonix Rovio R16)' },
      { kind: 'audiooutput', deviceId: 'geo-a2dp', label: 'Headphones (Geonix Rovio R16)' },
    ]);
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { enumerateDevices },
    });

    setStartupSplashActive(true);
    await useDacAudio.getState().refreshDevices(false, true);
    expect(useDacAudio.getState().dacConnectedToast).toBeNull();

    setStartupSplashActive(false);
    const toast = useDacAudio.getState().dacConnectedToast;
    expect(toast?.kind).toBe('bluetooth');
    expect(toast?.label).toBe('Headphones (Geonix Rovio R16)');
    expect(BLUETOOTH_CONNECT_JOKES).toContain(toast?.detail);
  });

  it('auto-detects Bluetooth and USB DACs from audioinput on iOS/iPadOS Safari when audiooutput is empty', async () => {
    const enumerateDevices = vi.fn<() => Promise<Array<Partial<MediaDeviceInfo>>>>();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { enumerateDevices },
    });

    // iPhone built-in mic only -> nothing detected
    enumerateDevices.mockResolvedValueOnce([
      { kind: 'audioinput', deviceId: 'mic-1', label: 'iPhone Microphone' },
    ]);
    await useDacAudio.getState().refreshDevices(false, false);
    expect(useDacAudio.getState().dacConnectedToast).toBeNull();

    // AirPods connected on iPhone (Safari exposes it under audioinput with empty audiooutput)
    enumerateDevices.mockResolvedValueOnce([
      { kind: 'audioinput', deviceId: 'mic-1', label: 'iPhone Microphone' },
      { kind: 'audioinput', deviceId: 'bt-in', label: 'AirPods Pro' },
    ]);
    const list = await useDacAudio.getState().refreshDevices(false, true);
    expect(list.some((d) => d.isLikelyBluetooth && d.label === 'AirPods Pro')).toBe(true);
    let toast = useDacAudio.getState().dacConnectedToast;
    expect(toast?.kind).toBe('bluetooth');
    expect(toast?.label).toBe('AirPods Pro');

    // AirPods disconnected on iPhone
    useDacAudio.getState().dismissDacToast();
    enumerateDevices.mockResolvedValueOnce([
      { kind: 'audioinput', deviceId: 'mic-1', label: 'iPhone Microphone' },
    ]);
    await useDacAudio.getState().refreshDevices(false, true);
    toast = useDacAudio.getState().dacConnectedToast;
    expect(toast?.kind).toBe('bluetooth-disconnected');
    expect(toast?.label).toBe('AirPods Pro');
  });

  it('marks labelsRedacted when Safari hides all devices and detects generic Headset Microphone on Safari', async () => {
    const enumerateDevices = vi.fn<() => Promise<Array<Partial<MediaDeviceInfo>>>>();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { enumerateDevices },
    });

    // Pre-permission Safari returns empty list
    enumerateDevices.mockResolvedValueOnce([]);
    await useDacAudio.getState().refreshDevices(false, false);
    expect(useDacAudio.getState().labelsRedacted).toBe(true);

    // Post-permission macOS/iOS Safari lists MacBook built-in mic (excluded) + generic Headset Microphone (detected)
    enumerateDevices.mockResolvedValueOnce([
      { kind: 'audioinput', deviceId: 'mic-mac', label: 'MacBook Pro Microphone' },
      { kind: 'audioinput', deviceId: 'bt-headset', label: 'Headset Microphone' },
    ]);
    const list = await useDacAudio.getState().refreshDevices(false, true);
    expect(list.some((d) => d.label === 'MacBook Pro Microphone')).toBe(false);
    expect(list.some((d) => d.isLikelyBluetooth && d.label === 'Headset Microphone')).toBe(true);
  });

  it('automatically switches sinkId to newly connected Bluetooth Stereo and USB DAC devices', async () => {
    const enumerateDevices = vi.fn<() => Promise<Array<Partial<MediaDeviceInfo>>>>();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { enumerateDevices },
    });

    // Boot on system speakers
    enumerateDevices.mockResolvedValueOnce([
      { kind: 'audiooutput', deviceId: 'default', label: 'Speakers (Realtek(R) Audio)' },
    ]);
    await useDacAudio.getState().refreshDevices(false, false);
    expect(useDacAudio.getState().sinkId).toBe('default');

    // Connect Bluetooth headset (Stereo + Hands-Free) -> auto-switches to Stereo (not Hands-Free)
    enumerateDevices.mockResolvedValueOnce([
      { kind: 'audiooutput', deviceId: 'default', label: 'Default - Speakers (Realtek(R) Audio)' },
      { kind: 'audiooutput', deviceId: 'bt-hfp', label: 'Headset (Sony WH-1000XM5 Hands-Free)' },
      { kind: 'audiooutput', deviceId: 'bt-stereo', label: 'Headphones (Sony WH-1000XM5 Stereo)' },
    ]);
    await useDacAudio.getState().refreshDevices(false, true);
    expect(useDacAudio.getState().sinkId).toBe('bt-stereo');
    expect(useDacAudio.getState().activeDeviceLabel).toBe('Headphones (Sony WH-1000XM5 Stereo)');
  });

  it('auto-switches and notifies on redacted-label hotplug in Desktop/Android browsers', async () => {
    const enumerateDevices = vi.fn<() => Promise<Array<Partial<MediaDeviceInfo>>>>();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { enumerateDevices },
    });

    // Boot with redacted labels (no mic permission)
    enumerateDevices.mockResolvedValueOnce([
      { kind: 'audiooutput', deviceId: 'default', label: '' },
    ]);
    await useDacAudio.getState().refreshDevices(false, false);
    expect(useDacAudio.getState().sinkId).toBe('default');

    // Newly plugged device appears with redacted label
    enumerateDevices.mockResolvedValueOnce([
      { kind: 'audiooutput', deviceId: 'default', label: '' },
      { kind: 'audiooutput', deviceId: 'ext-usb-1', label: '' },
    ]);
    await useDacAudio.getState().refreshDevices(false, true);
    expect(useDacAudio.getState().sinkId).toBe('ext-usb-1');
    expect(useDacAudio.getState().dacConnectedToast?.label).toBe('3.5mm / AUX / External Audio');
  });

  it('notifies on redacted-label audioinput hotplug in iOS Safari', async () => {
    const enumerateDevices = vi.fn<() => Promise<Array<Partial<MediaDeviceInfo>>>>();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { enumerateDevices },
    });

    // Boot on iOS Safari (no audiooutput, 1 redacted built-in mic)
    enumerateDevices.mockResolvedValueOnce([
      { kind: 'audioinput', deviceId: 'ios-mic', label: '' },
    ]);
    await useDacAudio.getState().refreshDevices(false, false);

    // Connect AirPods / Bluetooth / USB-C headset -> new redacted audioinput appears
    enumerateDevices.mockResolvedValueOnce([
      { kind: 'audioinput', deviceId: 'ios-mic', label: '' },
      { kind: 'audioinput', deviceId: 'airpods-in', label: '' },
    ]);
    await useDacAudio.getState().refreshDevices(false, true);
    expect(useDacAudio.getState().dacConnectedToast?.label).toBe('3.5mm / AUX / External Audio');
  });

  it('detects OS audio route change when default output keeps deviceId=default and only groupId changes', async () => {
    const enumerateDevices = vi.fn<() => Promise<Array<Partial<MediaDeviceInfo>>>>();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { enumerateDevices },
    });

    // Boot on Android Chrome with redacted default output
    enumerateDevices.mockResolvedValueOnce([
      { kind: 'audiooutput', deviceId: 'default', groupId: 'speaker-grp', label: '' },
    ]);
    await useDacAudio.getState().refreshDevices(false, false);

    // Connect Bluetooth / USB-C DAC: Android keeps deviceId='default', changes groupId
    enumerateDevices.mockResolvedValueOnce([
      { kind: 'audiooutput', deviceId: 'default', groupId: 'bt-grp-2', label: '' },
    ]);
    await useDacAudio.getState().refreshDevices(false, true);
    expect(useDacAudio.getState().dacConnectedToast?.label).toBe('3.5mm / AUX / External Audio');
  });

  it('differentiates USB DAC, Bluetooth, and 3.5mm / AUX wired jacks cleanly', async () => {
    const enumerateDevices = vi.fn<() => Promise<Array<Partial<MediaDeviceInfo>>>>();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { enumerateDevices },
    });

    enumerateDevices.mockResolvedValueOnce([
      { kind: 'audiooutput', deviceId: 'spk', label: 'Speakers (Realtek(R) Audio)' },
      { kind: 'audiooutput', deviceId: 'jack-1', label: 'Headphones (Realtek(R) Audio)' },
      { kind: 'audiooutput', deviceId: 'bt-1', label: 'Headphones (Sony WH-1000XM5 Stereo)' },
      { kind: 'audiooutput', deviceId: 'dac-1', label: 'FiiO KA11 USB Audio DAC' },
    ]);
    const list = await useDacAudio.getState().refreshDevices(false, false);
    expect(list.find((d) => d.deviceId === 'spk')?.connectionType).toBe('system');
    expect(list.find((d) => d.deviceId === 'jack-1')?.connectionType).toBe('jack');
    expect(list.find((d) => d.deviceId === 'bt-1')?.connectionType).toBe('bluetooth');
    expect(list.find((d) => d.deviceId === 'dac-1')?.connectionType).toBe('dac');
  });
});
