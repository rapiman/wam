// ../../wam/node_modules/@webaudiomodules/sdk/dist/index.js
var WebAudioModule = class {
  static get isWebAudioModuleConstructor() {
    return true;
  }
  static createInstance(groupId, audioContext, initialState) {
    return new this(groupId, audioContext).initialize(initialState);
  }
  constructor(groupId, audioContext) {
    this._groupId = groupId;
    this._audioContext = audioContext;
    this._initialized = false;
    this._audioNode = void 0;
    this._timestamp = performance.now();
    this._guiModuleUrl = void 0;
    this._descriptorUrl = "./descriptor.json";
    this._descriptor = {
      identifier: `com.webaudiomodule.default`,
      name: `WebAudioModule_${this.constructor.name}`,
      vendor: "WebAudioModuleVendor",
      description: "",
      version: "0.0.0",
      apiVersion: "2.0.0",
      thumbnail: "",
      keywords: [],
      isInstrument: false,
      website: "",
      hasAudioInput: true,
      hasAudioOutput: true,
      hasAutomationInput: true,
      hasAutomationOutput: true,
      hasMidiInput: true,
      hasMidiOutput: true,
      hasMpeInput: true,
      hasMpeOutput: true,
      hasOscInput: true,
      hasOscOutput: true,
      hasSysexInput: true,
      hasSysexOutput: true
    };
  }
  get isWebAudioModule() {
    return true;
  }
  get groupId() {
    return this._groupId;
  }
  get moduleId() {
    return this.descriptor.identifier;
  }
  get instanceId() {
    return this.moduleId + this._timestamp;
  }
  get descriptor() {
    return this._descriptor;
  }
  get identifier() {
    return this.descriptor.identifier;
  }
  get name() {
    return this.descriptor.name;
  }
  get vendor() {
    return this.descriptor.vendor;
  }
  get audioContext() {
    return this._audioContext;
  }
  get audioNode() {
    if (!this.initialized)
      console.warn("WAM should be initialized before getting the audioNode");
    return this._audioNode;
  }
  set audioNode(node) {
    this._audioNode = node;
  }
  get initialized() {
    return this._initialized;
  }
  set initialized(value) {
    this._initialized = value;
  }
  async createAudioNode(initialState) {
    throw new TypeError("createAudioNode() not provided");
  }
  async initialize(state) {
    if (!this._audioNode)
      this.audioNode = await this.createAudioNode();
    this.initialized = true;
    return this;
  }
  async _loadGui() {
    const url = this._guiModuleUrl;
    if (!url)
      throw new TypeError("Gui module not found");
    return import(
      /* webpackIgnore: true */
      url
    );
  }
  async _loadDescriptor() {
    const url = this._descriptorUrl;
    if (!url)
      throw new TypeError("Descriptor not found");
    const response = await fetch(url);
    const descriptor = await response.json();
    Object.assign(this._descriptor, descriptor);
    return this._descriptor;
  }
  async createGui() {
    if (!this.initialized)
      console.warn("Plugin should be initialized before getting the gui");
    if (!this._guiModuleUrl)
      return void 0;
    const { createElement } = await this._loadGui();
    return createElement(this);
  }
  destroyGui() {
  }
};
var WebAudioModule_default = WebAudioModule;
var getRingBuffer = (moduleId) => {
  const audioWorkletGlobalScope = globalThis;
  class RingBuffer2 {
    static getStorageForCapacity(capacity, Type) {
      if (!Type.BYTES_PER_ELEMENT) {
        throw new Error("Pass in a ArrayBuffer subclass");
      }
      const bytes = 8 + (capacity + 1) * Type.BYTES_PER_ELEMENT;
      return new SharedArrayBuffer(bytes);
    }
    constructor(sab, Type) {
      if (!Type.BYTES_PER_ELEMENT) {
        throw new Error("Pass a concrete typed array class as second argument");
      }
      this._Type = Type;
      this._capacity = (sab.byteLength - 8) / Type.BYTES_PER_ELEMENT;
      this.buf = sab;
      this.write_ptr = new Uint32Array(this.buf, 0, 1);
      this.read_ptr = new Uint32Array(this.buf, 4, 1);
      this.storage = new Type(this.buf, 8, this._capacity);
    }
    get type() {
      return this._Type.name;
    }
    push(elements) {
      const rd = Atomics.load(this.read_ptr, 0);
      const wr = Atomics.load(this.write_ptr, 0);
      if ((wr + 1) % this._storageCapacity() === rd) {
        return 0;
      }
      const toWrite = Math.min(this._availableWrite(rd, wr), elements.length);
      const firstPart = Math.min(this._storageCapacity() - wr, toWrite);
      const secondPart = toWrite - firstPart;
      this._copy(elements, 0, this.storage, wr, firstPart);
      this._copy(elements, firstPart, this.storage, 0, secondPart);
      Atomics.store(this.write_ptr, 0, (wr + toWrite) % this._storageCapacity());
      return toWrite;
    }
    pop(elements) {
      const rd = Atomics.load(this.read_ptr, 0);
      const wr = Atomics.load(this.write_ptr, 0);
      if (wr === rd) {
        return 0;
      }
      const isArray = !Number.isInteger(elements);
      const toRead = Math.min(this._availableRead(rd, wr), isArray ? elements.length : elements);
      if (isArray) {
        const firstPart = Math.min(this._storageCapacity() - rd, toRead);
        const secondPart = toRead - firstPart;
        this._copy(this.storage, rd, elements, 0, firstPart);
        this._copy(this.storage, 0, elements, firstPart, secondPart);
      }
      Atomics.store(this.read_ptr, 0, (rd + toRead) % this._storageCapacity());
      return toRead;
    }
    get empty() {
      const rd = Atomics.load(this.read_ptr, 0);
      const wr = Atomics.load(this.write_ptr, 0);
      return wr === rd;
    }
    get full() {
      const rd = Atomics.load(this.read_ptr, 0);
      const wr = Atomics.load(this.write_ptr, 0);
      return (wr + 1) % this._capacity !== rd;
    }
    get capacity() {
      return this._capacity - 1;
    }
    get availableRead() {
      const rd = Atomics.load(this.read_ptr, 0);
      const wr = Atomics.load(this.write_ptr, 0);
      return this._availableRead(rd, wr);
    }
    get availableWrite() {
      const rd = Atomics.load(this.read_ptr, 0);
      const wr = Atomics.load(this.write_ptr, 0);
      return this._availableWrite(rd, wr);
    }
    _availableRead(rd, wr) {
      if (wr > rd) {
        return wr - rd;
      }
      return wr + this._storageCapacity() - rd;
    }
    _availableWrite(rd, wr) {
      let rv = rd - wr - 1;
      if (wr >= rd) {
        rv += this._storageCapacity();
      }
      return rv;
    }
    _storageCapacity() {
      return this._capacity;
    }
    _copy(input, offsetInput, output, offsetOutput, size) {
      for (let i = 0; i < size; i++) {
        output[offsetOutput + i] = input[offsetInput + i];
      }
    }
  }
  if (audioWorkletGlobalScope.AudioWorkletProcessor) {
    const ModuleScope = audioWorkletGlobalScope.webAudioModules.getModuleScope(moduleId);
    if (!ModuleScope.RingBuffer)
      ModuleScope.RingBuffer = RingBuffer2;
  }
  return RingBuffer2;
};
var RingBuffer_default = getRingBuffer;
var getWamArrayRingBuffer = (moduleId) => {
  const audioWorkletGlobalScope = globalThis;
  class WamArrayRingBuffer {
    static DefaultArrayCapacity = 2;
    static getStorageForEventCapacity(RingBuffer2, arrayLength, arrayType, maxArrayCapacity = void 0) {
      if (maxArrayCapacity === void 0)
        maxArrayCapacity = WamArrayRingBuffer.DefaultArrayCapacity;
      else
        maxArrayCapacity = Math.max(maxArrayCapacity, WamArrayRingBuffer.DefaultArrayCapacity);
      if (!arrayType.BYTES_PER_ELEMENT) {
        throw new Error("Pass in a ArrayBuffer subclass");
      }
      const capacity = arrayLength * maxArrayCapacity;
      return RingBuffer2.getStorageForCapacity(capacity, arrayType);
    }
    constructor(RingBuffer2, sab, arrayLength, arrayType, maxArrayCapacity = void 0) {
      if (!arrayType.BYTES_PER_ELEMENT) {
        throw new Error("Pass in a ArrayBuffer subclass");
      }
      this._arrayLength = arrayLength;
      this._arrayType = arrayType;
      this._arrayElementSizeBytes = arrayType.BYTES_PER_ELEMENT;
      this._arraySizeBytes = this._arrayLength * this._arrayElementSizeBytes;
      this._sab = sab;
      if (maxArrayCapacity === void 0)
        maxArrayCapacity = WamArrayRingBuffer.DefaultArrayCapacity;
      else
        maxArrayCapacity = Math.max(maxArrayCapacity, WamArrayRingBuffer.DefaultArrayCapacity);
      this._arrayArray = new arrayType(this._arrayLength);
      this._rb = new RingBuffer2(this._sab, arrayType);
    }
    write(array) {
      if (array.length !== this._arrayLength)
        return false;
      const elementsAvailable = this._rb.availableWrite;
      if (elementsAvailable < this._arrayLength)
        return false;
      let success = true;
      const elementsWritten = this._rb.push(array);
      if (elementsWritten != this._arrayLength)
        success = false;
      return success;
    }
    read(array, newest) {
      if (array.length !== this._arrayLength)
        return false;
      const elementsAvailable = this._rb.availableRead;
      if (elementsAvailable < this._arrayLength)
        return false;
      if (newest && elementsAvailable > this._arrayLength)
        this._rb.pop(elementsAvailable - this._arrayLength);
      let success = false;
      const elementsRead = this._rb.pop(array);
      if (elementsRead === this._arrayLength)
        success = true;
      return success;
    }
  }
  if (audioWorkletGlobalScope.AudioWorkletProcessor) {
    const ModuleScope = audioWorkletGlobalScope.webAudioModules.getModuleScope(moduleId);
    if (!ModuleScope.WamArrayRingBuffer)
      ModuleScope.WamArrayRingBuffer = WamArrayRingBuffer;
  }
  return WamArrayRingBuffer;
};
var WamArrayRingBuffer_default = getWamArrayRingBuffer;
var getWamEventRingBuffer = (moduleId) => {
  const audioWorkletGlobalScope = globalThis;
  class WamEventRingBuffer2 {
    static DefaultExtraBytesPerEvent = 64;
    static WamEventBaseBytes = 4 + 1 + 8;
    static WamAutomationEventBytes = WamEventRingBuffer2.WamEventBaseBytes + 2 + 8 + 1;
    static WamTransportEventBytes = WamEventRingBuffer2.WamEventBaseBytes + 4 + 8 + 8 + 1 + 1 + 1;
    static WamMidiEventBytes = WamEventRingBuffer2.WamEventBaseBytes + 1 + 1 + 1;
    static WamBinaryEventBytes = WamEventRingBuffer2.WamEventBaseBytes + 4;
    static getStorageForEventCapacity(RingBuffer2, eventCapacity, maxBytesPerEvent = void 0) {
      if (maxBytesPerEvent === void 0)
        maxBytesPerEvent = WamEventRingBuffer2.DefaultExtraBytesPerEvent;
      else
        maxBytesPerEvent = Math.max(maxBytesPerEvent, WamEventRingBuffer2.DefaultExtraBytesPerEvent);
      const capacity = (Math.max(WamEventRingBuffer2.WamAutomationEventBytes, WamEventRingBuffer2.WamTransportEventBytes, WamEventRingBuffer2.WamMidiEventBytes, WamEventRingBuffer2.WamBinaryEventBytes) + maxBytesPerEvent) * eventCapacity;
      return RingBuffer2.getStorageForCapacity(capacity, Uint8Array);
    }
    constructor(RingBuffer2, sab, parameterIds, maxBytesPerEvent = void 0) {
      this._eventSizeBytes = {};
      this._encodeEventType = {};
      this._decodeEventType = {};
      const wamEventTypes = ["wam-automation", "wam-transport", "wam-midi", "wam-sysex", "wam-mpe", "wam-osc", "wam-info"];
      wamEventTypes.forEach((type, encodedType) => {
        let byteSize = 0;
        switch (type) {
          case "wam-automation":
            byteSize = WamEventRingBuffer2.WamAutomationEventBytes;
            break;
          case "wam-transport":
            byteSize = WamEventRingBuffer2.WamTransportEventBytes;
            break;
          case "wam-mpe":
          case "wam-midi":
            byteSize = WamEventRingBuffer2.WamMidiEventBytes;
            break;
          case "wam-osc":
          case "wam-sysex":
          case "wam-info":
            byteSize = WamEventRingBuffer2.WamBinaryEventBytes;
            break;
          default:
            break;
        }
        this._eventSizeBytes[type] = byteSize;
        this._encodeEventType[type] = encodedType;
        this._decodeEventType[encodedType] = type;
      });
      this._parameterCode = 0;
      this._parameterCodes = {};
      this._encodeParameterId = {};
      this._decodeParameterId = {};
      this.setParameterIds(parameterIds);
      this._sab = sab;
      if (maxBytesPerEvent === void 0)
        maxBytesPerEvent = WamEventRingBuffer2.DefaultExtraBytesPerEvent;
      else
        maxBytesPerEvent = Math.max(maxBytesPerEvent, WamEventRingBuffer2.DefaultExtraBytesPerEvent);
      this._eventBytesAvailable = Math.max(WamEventRingBuffer2.WamAutomationEventBytes, WamEventRingBuffer2.WamTransportEventBytes, WamEventRingBuffer2.WamMidiEventBytes, WamEventRingBuffer2.WamBinaryEventBytes) + maxBytesPerEvent;
      this._eventBytes = new ArrayBuffer(this._eventBytesAvailable);
      this._eventBytesView = new DataView(this._eventBytes);
      this._rb = new RingBuffer2(this._sab, Uint8Array);
      this._eventSizeArray = new Uint8Array(this._eventBytes, 0, 4);
      this._eventSizeView = new DataView(this._eventBytes, 0, 4);
    }
    _writeHeader(byteSize, type, time) {
      let byteOffset = 0;
      this._eventBytesView.setUint32(byteOffset, byteSize);
      byteOffset += 4;
      this._eventBytesView.setUint8(byteOffset, this._encodeEventType[type]);
      byteOffset += 1;
      this._eventBytesView.setFloat64(byteOffset, Number.isFinite(time) ? time : -1);
      byteOffset += 8;
      return byteOffset;
    }
    _encode(event) {
      let byteOffset = 0;
      const { type, time } = event;
      switch (event.type) {
        case "wam-automation":
          {
            if (!(event.data.id in this._encodeParameterId))
              break;
            const byteSize = this._eventSizeBytes[type];
            byteOffset = this._writeHeader(byteSize, type, time);
            const { data } = event;
            const encodedParameterId = this._encodeParameterId[data.id];
            const { value, normalized } = data;
            this._eventBytesView.setUint16(byteOffset, encodedParameterId);
            byteOffset += 2;
            this._eventBytesView.setFloat64(byteOffset, value);
            byteOffset += 8;
            this._eventBytesView.setUint8(byteOffset, normalized ? 1 : 0);
            byteOffset += 1;
          }
          break;
        case "wam-transport":
          {
            const byteSize = this._eventSizeBytes[type];
            byteOffset = this._writeHeader(byteSize, type, time);
            const { data } = event;
            const {
              currentBar,
              currentBarStarted,
              tempo,
              timeSigNumerator,
              timeSigDenominator,
              playing
            } = data;
            this._eventBytesView.setUint32(byteOffset, currentBar);
            byteOffset += 4;
            this._eventBytesView.setFloat64(byteOffset, currentBarStarted);
            byteOffset += 8;
            this._eventBytesView.setFloat64(byteOffset, tempo);
            byteOffset += 8;
            this._eventBytesView.setUint8(byteOffset, timeSigNumerator);
            byteOffset += 1;
            this._eventBytesView.setUint8(byteOffset, timeSigDenominator);
            byteOffset += 1;
            this._eventBytesView.setUint8(byteOffset, playing ? 1 : 0);
            byteOffset += 1;
          }
          break;
        case "wam-mpe":
        case "wam-midi":
          {
            const byteSize = this._eventSizeBytes[type];
            byteOffset = this._writeHeader(byteSize, type, time);
            const { data } = event;
            const { bytes } = data;
            let b = 0;
            while (b < 3) {
              this._eventBytesView.setUint8(byteOffset, bytes[b]);
              byteOffset += 1;
              b++;
            }
          }
          break;
        case "wam-osc":
        case "wam-sysex":
        case "wam-info":
          {
            let bytes = null;
            if (event.type === "wam-info") {
              const { data } = event;
              bytes = new TextEncoder().encode(data.instanceId);
            } else {
              const { data } = event;
              bytes = data.bytes;
            }
            const numBytes = bytes.length;
            const byteSize = this._eventSizeBytes[type];
            byteOffset = this._writeHeader(byteSize + numBytes, type, time);
            this._eventBytesView.setUint32(byteOffset, numBytes);
            byteOffset += 4;
            const bytesRequired = byteOffset + numBytes;
            if (bytesRequired > this._eventBytesAvailable)
              console.error(`Event requires ${bytesRequired} bytes but only ${this._eventBytesAvailable} have been allocated!`);
            const buffer = new Uint8Array(this._eventBytes, byteOffset, numBytes);
            buffer.set(bytes);
            byteOffset += numBytes;
          }
          break;
        default:
          break;
      }
      return new Uint8Array(this._eventBytes, 0, byteOffset);
    }
    _decode() {
      let byteOffset = 0;
      const type = this._decodeEventType[this._eventBytesView.getUint8(byteOffset)];
      byteOffset += 1;
      let time = this._eventBytesView.getFloat64(byteOffset);
      if (time === -1)
        time = void 0;
      byteOffset += 8;
      switch (type) {
        case "wam-automation": {
          const encodedParameterId = this._eventBytesView.getUint16(byteOffset);
          byteOffset += 2;
          const value = this._eventBytesView.getFloat64(byteOffset);
          byteOffset += 8;
          const normalized = !!this._eventBytesView.getUint8(byteOffset);
          byteOffset += 1;
          if (!(encodedParameterId in this._decodeParameterId))
            break;
          const id = this._decodeParameterId[encodedParameterId];
          const event = {
            type,
            time,
            data: {
              id,
              value,
              normalized
            }
          };
          return event;
        }
        case "wam-transport": {
          const currentBar = this._eventBytesView.getUint32(byteOffset);
          byteOffset += 4;
          const currentBarStarted = this._eventBytesView.getFloat64(byteOffset);
          byteOffset += 8;
          const tempo = this._eventBytesView.getFloat64(byteOffset);
          byteOffset += 8;
          const timeSigNumerator = this._eventBytesView.getUint8(byteOffset);
          byteOffset += 1;
          const timeSigDenominator = this._eventBytesView.getUint8(byteOffset);
          byteOffset += 1;
          const playing = this._eventBytesView.getUint8(byteOffset) == 1;
          byteOffset += 1;
          const event = {
            type,
            time,
            data: {
              currentBar,
              currentBarStarted,
              tempo,
              timeSigNumerator,
              timeSigDenominator,
              playing
            }
          };
          return event;
        }
        case "wam-mpe":
        case "wam-midi": {
          const bytes = [0, 0, 0];
          let b = 0;
          while (b < 3) {
            bytes[b] = this._eventBytesView.getUint8(byteOffset);
            byteOffset += 1;
            b++;
          }
          const event = {
            type,
            time,
            data: { bytes }
          };
          return event;
        }
        case "wam-osc":
        case "wam-sysex":
        case "wam-info": {
          const numBytes = this._eventBytesView.getUint32(byteOffset);
          byteOffset += 4;
          const bytes = new Uint8Array(numBytes);
          bytes.set(new Uint8Array(this._eventBytes, byteOffset, numBytes));
          byteOffset += numBytes;
          if (type === "wam-info") {
            const instanceId = new TextDecoder().decode(bytes);
            const data = { instanceId };
            return { type, time, data };
          } else {
            const data = { bytes };
            return { type, time, data };
          }
        }
        default:
          break;
      }
      return false;
    }
    write(...events) {
      const numEvents = events.length;
      let bytesAvailable = this._rb.availableWrite;
      let numSkipped = 0;
      let i = 0;
      while (i < numEvents) {
        const event = events[i];
        const bytes = this._encode(event);
        const eventSizeBytes = bytes.byteLength;
        let bytesWritten = 0;
        if (bytesAvailable >= eventSizeBytes) {
          if (eventSizeBytes === 0)
            numSkipped++;
          else
            bytesWritten = this._rb.push(bytes);
        } else
          break;
        bytesAvailable -= bytesWritten;
        i++;
      }
      return i - numSkipped;
    }
    read() {
      if (this._rb.empty)
        return [];
      const events = [];
      let bytesAvailable = this._rb.availableRead;
      let bytesRead = 0;
      while (bytesAvailable > 0) {
        bytesRead = this._rb.pop(this._eventSizeArray);
        bytesAvailable -= bytesRead;
        const eventSizeBytes = this._eventSizeView.getUint32(0);
        const eventBytes = new Uint8Array(this._eventBytes, 0, eventSizeBytes - 4);
        bytesRead = this._rb.pop(eventBytes);
        bytesAvailable -= bytesRead;
        const decodedEvent = this._decode();
        if (decodedEvent)
          events.push(decodedEvent);
      }
      return events;
    }
    setParameterIds(parameterIds) {
      this._encodeParameterId = {};
      this._decodeParameterId = {};
      parameterIds.forEach((parameterId) => {
        let parameterCode = -1;
        if (parameterId in this._parameterCodes)
          parameterCode = this._parameterCodes[parameterId];
        else {
          parameterCode = this._generateParameterCode();
          this._parameterCodes[parameterId] = parameterCode;
        }
        this._encodeParameterId[parameterId] = parameterCode;
        this._decodeParameterId[parameterCode] = parameterId;
      });
    }
    _generateParameterCode() {
      if (this._parameterCode > 65535)
        throw Error("Too many parameters have been registered!");
      return this._parameterCode++;
    }
  }
  if (audioWorkletGlobalScope.AudioWorkletProcessor) {
    const ModuleScope = audioWorkletGlobalScope.webAudioModules.getModuleScope(moduleId);
    if (!ModuleScope.WamEventRingBuffer)
      ModuleScope.WamEventRingBuffer = WamEventRingBuffer2;
  }
  return WamEventRingBuffer2;
};
var WamEventRingBuffer_default = getWamEventRingBuffer;
var addFunctionModule = (audioWorklet, processorFunction, ...injection) => {
  const text = `(${processorFunction.toString()})(${injection.map((s) => JSON.stringify(s)).join(", ")});`;
  const url = URL.createObjectURL(new Blob([text], { type: "text/javascript" }));
  return audioWorklet.addModule(url);
};
var addFunctionModule_default = addFunctionModule;
var getWamParameter = (moduleId) => {
  const audioWorkletGlobalScope = globalThis;
  class WamParameter {
    constructor(info) {
      this.info = info;
      this._value = info.defaultValue;
    }
    set value(value) {
      this._value = value;
    }
    get value() {
      return this._value;
    }
    set normalizedValue(valueNorm) {
      this.value = this.info.denormalize(valueNorm);
    }
    get normalizedValue() {
      return this.info.normalize(this.value);
    }
  }
  if (audioWorkletGlobalScope.AudioWorkletProcessor) {
    const ModuleScope = audioWorkletGlobalScope.webAudioModules.getModuleScope(moduleId);
    if (!ModuleScope.WamParameter)
      ModuleScope.WamParameter = WamParameter;
  }
  return WamParameter;
};
var WamParameter_default = getWamParameter;
var getWamParameterInfo = (moduleId) => {
  const audioWorkletGlobalScope = globalThis;
  const normExp = (x, e) => e === 0 ? x : x ** 1.5 ** -e;
  const denormExp = (x, e) => e === 0 ? x : x ** 1.5 ** e;
  const normalize = (x, min, max, e = 0) => min === 0 && max === 1 ? normExp(x, e) : normExp((x - min) / (max - min) || 0, e);
  const denormalize = (x, min, max, e = 0) => min === 0 && max === 1 ? denormExp(x, e) : denormExp(x, e) * (max - min) + min;
  const inRange = (x, min, max) => x >= min && x <= max;
  class WamParameterInfo {
    constructor(id, config = {}) {
      let {
        type,
        label,
        defaultValue,
        minValue,
        maxValue,
        discreteStep,
        exponent,
        choices,
        units
      } = config;
      if (type === void 0)
        type = "float";
      if (label === void 0)
        label = "";
      if (defaultValue === void 0)
        defaultValue = 0;
      if (choices === void 0)
        choices = [];
      if (type === "boolean" || type === "choice") {
        discreteStep = 1;
        minValue = 0;
        if (choices.length)
          maxValue = choices.length - 1;
        else
          maxValue = 1;
      } else {
        if (minValue === void 0)
          minValue = 0;
        if (maxValue === void 0)
          maxValue = 1;
        if (discreteStep === void 0)
          discreteStep = 0;
        if (exponent === void 0)
          exponent = 0;
        if (units === void 0)
          units = "";
      }
      const errBase = `Param config error | ${id}: `;
      if (minValue >= maxValue)
        throw Error(errBase.concat("minValue must be less than maxValue"));
      if (!inRange(defaultValue, minValue, maxValue))
        throw Error(errBase.concat("defaultValue out of range"));
      if (discreteStep % 1 || discreteStep < 0) {
        throw Error(errBase.concat("discreteStep must be a non-negative integer"));
      } else if (discreteStep > 0 && (minValue % 1 || maxValue % 1 || defaultValue % 1)) {
        throw Error(errBase.concat("non-zero discreteStep requires integer minValue, maxValue, and defaultValue"));
      }
      if (type === "choice" && !choices.length) {
        throw Error(errBase.concat("choice type parameter requires list of strings in choices"));
      }
      this.id = id;
      this.label = label;
      this.type = type;
      this.defaultValue = defaultValue;
      this.minValue = minValue;
      this.maxValue = maxValue;
      this.discreteStep = discreteStep;
      this.exponent = exponent;
      this.choices = choices;
      this.units = units;
    }
    normalize(value) {
      return normalize(value, this.minValue, this.maxValue, this.exponent);
    }
    denormalize(valueNorm) {
      return denormalize(valueNorm, this.minValue, this.maxValue, this.exponent);
    }
    valueString(value) {
      if (this.choices)
        return this.choices[value];
      if (this.units !== "")
        return `${value} ${this.units}`;
      return `${value}`;
    }
  }
  if (audioWorkletGlobalScope.AudioWorkletProcessor) {
    const ModuleScope = audioWorkletGlobalScope.webAudioModules.getModuleScope(moduleId);
    if (!ModuleScope.WamParameterInfo)
      ModuleScope.WamParameterInfo = WamParameterInfo;
  }
  return WamParameterInfo;
};
var WamParameterInfo_default = getWamParameterInfo;
var getWamParameterInterpolator = (moduleId) => {
  const audioWorkletGlobalScope = globalThis;
  const samplesPerQuantum = 128;
  const nullTableKey = "0_0";
  class WamParameterInterpolator {
    static _tables;
    static _tableReferences;
    constructor(info, samplesPerInterpolation, skew = 0) {
      if (!WamParameterInterpolator._tables) {
        WamParameterInterpolator._tables = { nullTableKey: new Float32Array(0) };
        WamParameterInterpolator._tableReferences = { nullTableKey: [] };
      }
      this.info = info;
      this.values = new Float32Array(samplesPerQuantum);
      this._tableKey = nullTableKey;
      this._table = WamParameterInterpolator._tables[this._tableKey];
      this._skew = 2;
      const { discreteStep } = info;
      this._discrete = !!discreteStep;
      this._N = this._discrete ? 0 : samplesPerInterpolation;
      this._n = 0;
      this._startValue = info.defaultValue;
      this._endValue = info.defaultValue;
      this._currentValue = info.defaultValue;
      this._deltaValue = 0;
      this._inverted = false;
      this._changed = true;
      this._filled = 0;
      if (!this._discrete)
        this.setSkew(skew);
      else
        this._skew = 0;
      this.setStartValue(this._startValue);
    }
    _removeTableReference(oldKey) {
      if (oldKey === nullTableKey)
        return;
      const { id } = this.info;
      const references = WamParameterInterpolator._tableReferences[oldKey];
      if (references) {
        const index = references.indexOf(id);
        if (index !== -1)
          references.splice(index, 1);
        if (references.length === 0) {
          delete WamParameterInterpolator._tables[oldKey];
          delete WamParameterInterpolator._tableReferences[oldKey];
        }
      }
    }
    setSkew(skew) {
      if (this._skew === skew || this._discrete)
        return;
      if (skew < -1 || skew > 1)
        throw Error("skew must be in range [-1.0, 1.0]");
      const newKey = [this._N, skew].join("_");
      const oldKey = this._tableKey;
      const { id } = this.info;
      if (newKey === oldKey)
        return;
      if (WamParameterInterpolator._tables[newKey]) {
        const references = WamParameterInterpolator._tableReferences[newKey];
        if (references)
          references.push(id);
        else
          WamParameterInterpolator._tableReferences[newKey] = [id];
      } else {
        let e = Math.abs(skew);
        e = Math.pow(3 - e, e * (e + 2));
        const linear = e === 1;
        const N = this._N;
        const table = new Float32Array(N + 1);
        if (linear)
          for (let n = 0; n <= N; ++n)
            table[n] = n / N;
        else
          for (let n = 0; n <= N; ++n)
            table[n] = (n / N) ** e;
        WamParameterInterpolator._tables[newKey] = table;
        WamParameterInterpolator._tableReferences[newKey] = [id];
      }
      this._removeTableReference(oldKey);
      this._skew = skew;
      this._tableKey = newKey;
      this._table = WamParameterInterpolator._tables[this._tableKey];
    }
    setStartValue(value, fill = true) {
      this._n = this._N;
      this._startValue = value;
      this._endValue = value;
      this._currentValue = value;
      this._deltaValue = 0;
      this._inverted = false;
      if (fill) {
        this.values.fill(value);
        this._changed = true;
        this._filled = this.values.length;
      } else {
        this._changed = false;
        this._filled = 0;
      }
    }
    setEndValue(value) {
      if (value === this._endValue)
        return;
      this._n = 0;
      this._startValue = this._currentValue;
      this._endValue = value;
      this._deltaValue = this._endValue - this._startValue;
      this._inverted = this._deltaValue > 0 && this._skew >= 0 || this._deltaValue <= 0 && this._skew < 0;
      this._changed = false;
      this._filled = 0;
    }
    process(startSample, endSample) {
      if (this.done)
        return;
      const length = endSample - startSample;
      let fill = 0;
      const change = this._N - this._n;
      if (this._discrete || !change)
        fill = length;
      else {
        if (change < length) {
          fill = Math.min(length - change, samplesPerQuantum);
          endSample -= fill;
        }
        if (endSample > startSample) {
          if (this._inverted) {
            for (let i = startSample; i < endSample; ++i) {
              const tableValue = 1 - this._table[this._N - ++this._n];
              this.values[i] = this._startValue + tableValue * this._deltaValue;
            }
          } else {
            for (let i = startSample; i < endSample; ++i) {
              const tableValue = this._table[++this._n];
              this.values[i] = this._startValue + tableValue * this._deltaValue;
            }
          }
        }
        if (fill > 0) {
          startSample = endSample;
          endSample += fill;
        }
      }
      if (fill > 0) {
        this.values.fill(this._endValue, startSample, endSample);
        this._filled += fill;
      }
      this._currentValue = this.values[endSample - 1];
      if (this._n === this._N) {
        if (!this._changed)
          this._changed = true;
        else if (this._filled >= this.values.length) {
          this.setStartValue(this._endValue, false);
          this._changed = true;
          this._filled = this.values.length;
        }
      }
    }
    get done() {
      return this._changed && this._filled === this.values.length;
    }
    is(value) {
      return this._endValue === value && this.done;
    }
    destroy() {
      this._removeTableReference(this._tableKey);
    }
  }
  if (audioWorkletGlobalScope.AudioWorkletProcessor) {
    const ModuleScope = audioWorkletGlobalScope.webAudioModules.getModuleScope(moduleId);
    if (!ModuleScope.WamParameterInterpolator)
      ModuleScope.WamParameterInterpolator = WamParameterInterpolator;
  }
  return WamParameterInterpolator;
};
var WamParameterInterpolator_default = getWamParameterInterpolator;
var getWamProcessor = (moduleId) => {
  const audioWorkletGlobalScope = globalThis;
  const {
    AudioWorkletProcessor,
    webAudioModules
  } = audioWorkletGlobalScope;
  const ModuleScope = audioWorkletGlobalScope.webAudioModules.getModuleScope(moduleId);
  const {
    RingBuffer: RingBuffer2,
    WamEventRingBuffer: WamEventRingBuffer2,
    WamParameter,
    WamParameterInterpolator
  } = ModuleScope;
  class WamProcessor extends AudioWorkletProcessor {
    constructor(options) {
      super();
      const {
        groupId,
        moduleId: moduleId2,
        instanceId,
        useSab
      } = options.processorOptions;
      if (!moduleId2)
        throw Error("must provide moduleId argument in processorOptions!");
      if (!instanceId)
        throw Error("must provide instanceId argument in processorOptions!");
      this.groupId = groupId;
      this.moduleId = moduleId2;
      this.instanceId = instanceId;
      this._samplesPerQuantum = 128;
      this._compensationDelay = 0;
      this._parameterInfo = {};
      this._parameterState = {};
      this._parameterInterpolators = {};
      this._eventQueue = [];
      this._pendingResponses = {};
      this._useSab = !!useSab && !!globalThis.SharedArrayBuffer;
      this._eventSabReady = false;
      this._audioToMainEventSab = null;
      this._mainToAudioEventSab = null;
      this._eventWriter = null;
      this._eventReader = null;
      this._initialized = false;
      this._destroyed = false;
      this._eventQueueRequiresSort = false;
      webAudioModules.addWam(this);
      this.port.onmessage = this._onMessage.bind(this);
      if (this._useSab)
        this._configureSab();
    }
    getCompensationDelay() {
      return this._compensationDelay;
    }
    scheduleEvents(...events) {
      let i = 0;
      while (i < events.length) {
        this._eventQueue.push({ id: 0, event: events[i] });
        i++;
      }
      this._eventQueueRequiresSort = this._eventQueue.length > 1;
    }
    emitEvents(...events) {
      webAudioModules.emitEvents(this, ...events);
    }
    clearEvents() {
      this._eventQueue = [];
    }
    process(inputs, outputs, parameters) {
      if (!this._initialized)
        return true;
      if (this._destroyed)
        return false;
      if (this._eventSabReady)
        this.scheduleEvents(...this._eventReader.read());
      const processingSlices = this._getProcessingSlices();
      let i = 0;
      while (i < processingSlices.length) {
        const { range, events } = processingSlices[i];
        const [startSample, endSample] = range;
        let j = 0;
        while (j < events.length) {
          this._processEvent(events[j]);
          j++;
        }
        this._interpolateParameterValues(startSample, endSample);
        this._process(startSample, endSample, inputs, outputs, parameters);
        i++;
      }
      return true;
    }
    destroy() {
      this._destroyed = true;
      this.port.close();
      webAudioModules.removeWam(this);
    }
    _generateWamParameterInfo() {
      return {};
    }
    _initialize() {
      this._parameterState = {};
      this._parameterInterpolators = {};
      this._parameterInfo = this._generateWamParameterInfo();
      Object.keys(this._parameterInfo).forEach((parameterId) => {
        const info = this._parameterInfo[parameterId];
        this._parameterState[parameterId] = new WamParameter(this._parameterInfo[parameterId]);
        this._parameterInterpolators[parameterId] = new WamParameterInterpolator(info, 256);
      });
    }
    _configureSab() {
      const eventCapacity = 2 ** 10;
      const parameterIds = Object.keys(this._parameterInfo);
      if (this._eventSabReady) {
        this._eventWriter.setParameterIds(parameterIds);
        this._eventReader.setParameterIds(parameterIds);
      }
      this.port.postMessage({ eventSab: { eventCapacity, parameterIds } });
    }
    async _onMessage(message) {
      if (message.data.request) {
        const {
          id,
          request,
          content
        } = message.data;
        const response = { id, response: request };
        const requestComponents = request.split("/");
        const verb = requestComponents[0];
        const noun = requestComponents[1];
        response.content = "error";
        if (verb === "get") {
          if (noun === "parameterInfo") {
            let { parameterIds } = content;
            if (!parameterIds.length)
              parameterIds = Object.keys(this._parameterInfo);
            const parameterInfo = {};
            let i = 0;
            while (i < parameterIds.length) {
              const parameterId = parameterIds[i];
              parameterInfo[parameterId] = this._parameterInfo[parameterId];
              i++;
            }
            response.content = parameterInfo;
          } else if (noun === "parameterValues") {
            let { normalized, parameterIds } = content;
            response.content = this._getParameterValues(normalized, parameterIds);
          } else if (noun === "state") {
            response.content = this._getState();
          } else if (noun === "compensationDelay") {
            response.content = this.getCompensationDelay();
          }
        } else if (verb === "set") {
          if (noun === "parameterValues") {
            const { parameterValues } = content;
            this._setParameterValues(parameterValues, true);
            delete response.content;
          } else if (noun === "state") {
            const { state } = content;
            this._setState(state);
            delete response.content;
          }
        } else if (verb === "add") {
          if (noun === "event") {
            const { event } = content;
            this._eventQueue.push({ id, event });
            this._eventQueueRequiresSort = this._eventQueue.length > 1;
            return;
          }
        } else if (verb === "remove") {
          if (noun === "events") {
            const ids = this._eventQueue.map((queued) => queued.id);
            this.clearEvents();
            response.content = ids;
          }
        } else if (verb === "connect") {
          if (noun === "events") {
            const { wamInstanceId, output } = content;
            this._connectEvents(wamInstanceId, output);
            delete response.content;
          }
        } else if (verb === "disconnect") {
          if (noun === "events") {
            const { wamInstanceId, output } = content;
            this._disconnectEvents(wamInstanceId, output);
            delete response.content;
          }
        } else if (verb === "initialize") {
          if (noun === "processor") {
            this._initialize();
            this._initialized = true;
            delete response.content;
          } else if (noun === "eventSab") {
            const { mainToAudioEventSab, audioToMainEventSab } = content;
            this._audioToMainEventSab = audioToMainEventSab;
            this._mainToAudioEventSab = mainToAudioEventSab;
            const parameterIds = Object.keys(this._parameterInfo);
            this._eventWriter = new WamEventRingBuffer2(RingBuffer2, this._audioToMainEventSab, parameterIds);
            this._eventReader = new WamEventRingBuffer2(RingBuffer2, this._mainToAudioEventSab, parameterIds);
            this._eventSabReady = true;
            delete response.content;
          }
        }
        this.port.postMessage(response);
      } else if (message.data.destroy) {
        this.destroy();
      }
    }
    _onTransport(transportData) {
      console.error("_onTransport not implemented!");
    }
    _onMidi(midiData) {
      console.error("_onMidi not implemented!");
    }
    _onSysex(sysexData) {
      console.error("_onMidi not implemented!");
    }
    _onMpe(mpeData) {
      console.error("_onMpe not implemented!");
    }
    _onOsc(oscData) {
      console.error("_onOsc not implemented!");
    }
    _setState(state) {
      if (state.parameterValues)
        this._setParameterValues(state.parameterValues, false);
    }
    _getState() {
      return { parameterValues: this._getParameterValues(false) };
    }
    _getParameterValues(normalized, parameterIds) {
      const parameterValues = {};
      if (!parameterIds || !parameterIds.length)
        parameterIds = Object.keys(this._parameterState);
      let i = 0;
      while (i < parameterIds.length) {
        const id = parameterIds[i];
        const parameter = this._parameterState[id];
        parameterValues[id] = {
          id,
          value: normalized ? parameter.normalizedValue : parameter.value,
          normalized
        };
        i++;
      }
      return parameterValues;
    }
    _setParameterValues(parameterUpdates, interpolate) {
      const parameterIds = Object.keys(parameterUpdates);
      let i = 0;
      while (i < parameterIds.length) {
        this._setParameterValue(parameterUpdates[parameterIds[i]], interpolate);
        i++;
      }
    }
    _setParameterValue(parameterUpdate, interpolate) {
      const { id, value, normalized } = parameterUpdate;
      const parameter = this._parameterState[id];
      if (!parameter)
        return;
      if (!normalized)
        parameter.value = value;
      else
        parameter.normalizedValue = value;
      const interpolator = this._parameterInterpolators[id];
      if (interpolate)
        interpolator.setEndValue(parameter.value);
      else
        interpolator.setStartValue(parameter.value);
    }
    _interpolateParameterValues(startIndex, endIndex) {
      const parameterIds = Object.keys(this._parameterInterpolators);
      let i = 0;
      while (i < parameterIds.length) {
        this._parameterInterpolators[parameterIds[i]].process(startIndex, endIndex);
        i++;
      }
    }
    _connectEvents(wamInstanceId, output) {
      webAudioModules.connectEvents(this.groupId, this.instanceId, wamInstanceId, output);
    }
    _disconnectEvents(wamInstanceId, output) {
      if (typeof wamInstanceId === "undefined") {
        webAudioModules.disconnectEvents(this.groupId, this.instanceId);
        return;
      }
      webAudioModules.disconnectEvents(this.groupId, this.instanceId, wamInstanceId, output);
    }
    _getProcessingSlices() {
      const response = "add/event";
      const { currentTime, sampleRate: sampleRate2 } = audioWorkletGlobalScope;
      const eventsBySampleIndex = {};
      if (this._eventQueueRequiresSort) {
        this._eventQueue.sort((a, b) => a.event.time - b.event.time);
        this._eventQueueRequiresSort = false;
      }
      let i = 0;
      while (i < this._eventQueue.length) {
        const { id, event } = this._eventQueue[i];
        const offsetSec = event.time - currentTime;
        const sampleIndex = offsetSec > 0 ? Math.round(offsetSec * sampleRate2) : 0;
        if (sampleIndex < this._samplesPerQuantum) {
          if (eventsBySampleIndex[sampleIndex])
            eventsBySampleIndex[sampleIndex].push(event);
          else
            eventsBySampleIndex[sampleIndex] = [event];
          if (id)
            this.port.postMessage({ id, response });
          else if (this._eventSabReady)
            this._eventWriter.write(event);
          else
            this.port.postMessage({ event });
          this._eventQueue.shift();
          i = -1;
        } else
          break;
        i++;
      }
      const processingSlices = [];
      const keys = Object.keys(eventsBySampleIndex);
      if (keys[0] !== "0") {
        keys.unshift("0");
        eventsBySampleIndex["0"] = [];
      }
      const lastIndex = keys.length - 1;
      i = 0;
      while (i < keys.length) {
        const key = keys[i];
        const startSample = parseInt(key);
        const endSample = i < lastIndex ? parseInt(keys[i + 1]) : this._samplesPerQuantum;
        processingSlices.push({ range: [startSample, endSample], events: eventsBySampleIndex[key] });
        i++;
      }
      return processingSlices;
    }
    _processEvent(event) {
      switch (event.type) {
        case "wam-automation":
          this._setParameterValue(event.data, true);
          break;
        case "wam-transport":
          this._onTransport(event.data);
          break;
        case "wam-midi":
          this._onMidi(event.data);
          break;
        case "wam-sysex":
          this._onSysex(event.data);
          break;
        case "wam-mpe":
          this._onMpe(event.data);
          break;
        case "wam-osc":
          this._onOsc(event.data);
          break;
        default:
          break;
      }
    }
    _process(startSample, endSample, inputs, outputs, parameters) {
      console.error("_process not implemented!");
    }
  }
  if (audioWorkletGlobalScope.AudioWorkletProcessor) {
    if (!ModuleScope.WamProcessor)
      ModuleScope.WamProcessor = WamProcessor;
  }
  return WamProcessor;
};
var WamProcessor_default = getWamProcessor;
var RingBuffer = RingBuffer_default();
var WamEventRingBuffer = WamEventRingBuffer_default();
var WamNode = class extends AudioWorkletNode {
  static async addModules(audioContext, moduleId) {
    const { audioWorklet } = audioContext;
    await addFunctionModule_default(audioWorklet, RingBuffer_default, moduleId);
    await addFunctionModule_default(audioWorklet, WamEventRingBuffer_default, moduleId);
    await addFunctionModule_default(audioWorklet, WamArrayRingBuffer_default, moduleId);
    await addFunctionModule_default(audioWorklet, WamParameter_default, moduleId);
    await addFunctionModule_default(audioWorklet, WamParameterInfo_default, moduleId);
    await addFunctionModule_default(audioWorklet, WamParameterInterpolator_default, moduleId);
    await addFunctionModule_default(audioWorklet, WamProcessor_default, moduleId);
  }
  constructor(module, options) {
    const { audioContext, groupId, moduleId, instanceId } = module;
    options.processorOptions = {
      groupId,
      moduleId,
      instanceId,
      ...options.processorOptions
    };
    super(audioContext, moduleId, options);
    this.module = module;
    this._supportedEventTypes = /* @__PURE__ */ new Set(["wam-automation", "wam-transport", "wam-midi", "wam-sysex", "wam-mpe", "wam-osc"]);
    this._messageId = 1;
    this._pendingResponses = {};
    this._pendingEvents = {};
    this._useSab = false;
    this._eventSabReady = false;
    this._destroyed = false;
    this.port.onmessage = this._onMessage.bind(this);
  }
  get groupId() {
    return this.module.groupId;
  }
  get moduleId() {
    return this.module.moduleId;
  }
  get instanceId() {
    return this.module.instanceId;
  }
  async getParameterInfo(...parameterIds) {
    const request = "get/parameterInfo";
    const id = this._generateMessageId();
    return new Promise((resolve) => {
      this._pendingResponses[id] = resolve;
      this.port.postMessage({
        id,
        request,
        content: { parameterIds }
      });
    });
  }
  async getParameterValues(normalized, ...parameterIds) {
    const request = "get/parameterValues";
    const id = this._generateMessageId();
    return new Promise((resolve) => {
      this._pendingResponses[id] = resolve;
      this.port.postMessage({
        id,
        request,
        content: { normalized, parameterIds }
      });
    });
  }
  async setParameterValues(parameterValues) {
    const request = "set/parameterValues";
    const id = this._generateMessageId();
    return new Promise((resolve) => {
      this._pendingResponses[id] = resolve;
      this.port.postMessage({
        id,
        request,
        content: { parameterValues }
      });
    });
  }
  async getState() {
    const request = "get/state";
    const id = this._generateMessageId();
    return new Promise((resolve) => {
      this._pendingResponses[id] = resolve;
      this.port.postMessage({ id, request });
    });
  }
  async setState(state) {
    const request = "set/state";
    const id = this._generateMessageId();
    return new Promise((resolve) => {
      this._pendingResponses[id] = resolve;
      this.port.postMessage({
        id,
        request,
        content: { state }
      });
    });
  }
  async getCompensationDelay() {
    const request = "get/compensationDelay";
    const id = this._generateMessageId();
    return new Promise((resolve) => {
      this._pendingResponses[id] = resolve;
      this.port.postMessage({ id, request });
    });
  }
  addEventListener(type, callback, options) {
    if (this._supportedEventTypes.has(type))
      super.addEventListener(type, callback, options);
  }
  removeEventListener(type, callback, options) {
    if (this._supportedEventTypes.has(type))
      super.removeEventListener(type, callback, options);
  }
  scheduleEvents(...events) {
    let i = 0;
    const numEvents = events.length;
    if (this._eventSabReady) {
      i = this._eventWriter.write(...events);
    }
    while (i < numEvents) {
      const event = events[i];
      const request = "add/event";
      const id = this._generateMessageId();
      let processed = false;
      new Promise((resolve, reject) => {
        this._pendingResponses[id] = resolve;
        this._pendingEvents[id] = () => {
          if (!processed)
            reject();
        };
        this.port.postMessage({
          id,
          request,
          content: { event }
        });
      }).then((resolved) => {
        processed = true;
        delete this._pendingEvents[id];
        this._onEvent(event);
      }).catch((rejected) => {
        delete this._pendingResponses[id];
      });
      i++;
    }
  }
  async clearEvents() {
    const request = "remove/events";
    const id = this._generateMessageId();
    const ids = Object.keys(this._pendingEvents);
    if (ids.length) {
      return new Promise((resolve) => {
        this._pendingResponses[id] = resolve;
        this.port.postMessage({ id, request });
      }).then((clearedIds) => {
        clearedIds.forEach((clearedId) => {
          this._pendingEvents[clearedId]();
          delete this._pendingEvents[clearedId];
        });
      });
    }
  }
  connectEvents(toId, output) {
    const request = "connect/events";
    const id = this._generateMessageId();
    new Promise((resolve, reject) => {
      this._pendingResponses[id] = resolve;
      this.port.postMessage({
        id,
        request,
        content: { wamInstanceId: toId, output }
      });
    });
  }
  disconnectEvents(toId, output) {
    const request = "disconnect/events";
    const id = this._generateMessageId();
    new Promise((resolve, reject) => {
      this._pendingResponses[id] = resolve;
      this.port.postMessage({
        id,
        request,
        content: { wamInstanceId: toId, output }
      });
    });
  }
  destroy() {
    if (this._audioToMainInterval)
      clearInterval(this._audioToMainInterval);
    this.port.postMessage({ destroy: true });
    this.port.close();
    this.disconnect();
    this._destroyed = true;
  }
  _generateMessageId() {
    return this._messageId++;
  }
  async _initialize() {
    const request = "initialize/processor";
    const id = this._generateMessageId();
    return new Promise((resolve) => {
      this._pendingResponses[id] = resolve;
      this.port.postMessage({ id, request });
    });
  }
  _onMessage(message) {
    const { data } = message;
    const { response, event, eventSab } = data;
    if (response) {
      const { id, content } = data;
      const resolvePendingResponse = this._pendingResponses[id];
      if (resolvePendingResponse) {
        delete this._pendingResponses[id];
        resolvePendingResponse(content);
      }
    } else if (eventSab) {
      this._useSab = true;
      const { eventCapacity, parameterIds } = eventSab;
      if (this._eventSabReady) {
        this._eventWriter.setParameterIds(parameterIds);
        this._eventReader.setParameterIds(parameterIds);
        return;
      }
      this._mainToAudioEventSab = WamEventRingBuffer.getStorageForEventCapacity(RingBuffer, eventCapacity);
      this._audioToMainEventSab = WamEventRingBuffer.getStorageForEventCapacity(RingBuffer, eventCapacity);
      this._eventWriter = new WamEventRingBuffer(RingBuffer, this._mainToAudioEventSab, parameterIds);
      this._eventReader = new WamEventRingBuffer(RingBuffer, this._audioToMainEventSab, parameterIds);
      const request = "initialize/eventSab";
      const id = this._generateMessageId();
      new Promise((resolve, reject) => {
        this._pendingResponses[id] = resolve;
        this.port.postMessage({
          id,
          request,
          content: {
            mainToAudioEventSab: this._mainToAudioEventSab,
            audioToMainEventSab: this._audioToMainEventSab
          }
        });
      }).then((resolved) => {
        this._eventSabReady = true;
        this._audioToMainInterval = setInterval(() => {
          const events = this._eventReader.read();
          events.forEach((e) => {
            this._onEvent(e);
          });
        }, 100);
      });
    } else if (event)
      this._onEvent(event);
  }
  _onEvent(event) {
    const { type } = event;
    this.dispatchEvent(new CustomEvent(type, {
      bubbles: true,
      detail: event
    }));
  }
};

// ../../wam/ecualizador/descriptor.json
var descriptor_default = {
  identifier: "org.wedwed.pizarrita.ecualizador",
  name: "Ecualizador param\xE9trico",
  vendor: "Pizarrita",
  description: "Ecualizador de 8 bandas (campana, repisas, cortes y muesca) que se arrastran sobre la curva, con el espectro detr\xE1s",
  version: "0.1.0",
  apiVersion: "2.0.0",
  thumbnail: "",
  keywords: ["effect", "equalizer", "eq", "filter"],
  isInstrument: false,
  website: "",
  hasAudioInput: true,
  hasAudioOutput: true,
  hasAutomationInput: true,
  hasAutomationOutput: false,
  hasMidiInput: false,
  hasMidiOutput: false,
  hasMpeInput: false,
  hasMpeOutput: false,
  hasOscInput: false,
  hasOscOutput: false,
  hasSysexInput: false,
  hasSysexOutput: false
};

// ../../wam/comun/hilo.js
function mandarConFunciones(audioWorklet, fn, moduleId, ...cosas) {
  const args = cosas.map((c) => `, ${typeof c === "function" ? c.toString() : JSON.stringify(c === void 0 ? null : c)}`).join("");
  const texto = `(${fn.toString()})(${JSON.stringify(moduleId)}${args});`;
  const url = URL.createObjectURL(new Blob([texto], { type: "text/javascript" }));
  return audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url));
}

// ../../wam/ecualizador/nucleo.js
function nucleoEq() {
  const TIPOS2 = ["Campana", "Repisa baja", "Repisa alta", "Corte bajo", "Corte alto", "Muesca"];
  const conGanancia2 = (tipo) => tipo <= 2;
  const PENDIENTES2 = ["12 dB/oct", "24 dB/oct", "36 dB/oct", "48 dB/oct"];
  const esCorte2 = (tipo) => tipo === 3 || tipo === 4;
  const etapas2 = (tipo, pend) => esCorte2(tipo) ? Math.min(4, Math.max(1, (pend | 0) + 1)) : 1;
  const qEtapa2 = (q, k, n) => {
    if (n <= 1) return q;
    const plano = 1 / (2 * Math.cos(Math.PI * (2 * k + 1) / (4 * n)));
    return k === n - 1 ? plano * (q / Math.SQRT1_2) : plano;
  };
  const coefs2 = (c, tipo, frec, ganDb, q, fm) => {
    const f = Math.min(0.49 * fm, Math.max(10, frec));
    const w = 2 * Math.PI * f / fm;
    const cs = Math.cos(w);
    const alfa = Math.sin(w) / (2 * Math.max(0.05, q));
    const A = 10 ** (ganDb / 40);
    let b0;
    let b1;
    let b2;
    let a0;
    let a1;
    let a2;
    if (tipo === 0) {
      b0 = 1 + alfa * A;
      b1 = -2 * cs;
      b2 = 1 - alfa * A;
      a0 = 1 + alfa / A;
      a1 = -2 * cs;
      a2 = 1 - alfa / A;
    } else if (tipo === 1 || tipo === 2) {
      const s = tipo === 1 ? 1 : -1;
      const r = 2 * Math.sqrt(A) * alfa;
      b0 = A * (A + 1 - s * (A - 1) * cs + r);
      b1 = s * 2 * A * (A - 1 - s * (A + 1) * cs);
      b2 = A * (A + 1 - s * (A - 1) * cs - r);
      a0 = A + 1 + s * (A - 1) * cs + r;
      a1 = -s * 2 * (A - 1 + s * (A + 1) * cs);
      a2 = A + 1 + s * (A - 1) * cs - r;
    } else {
      a0 = 1 + alfa;
      a1 = -2 * cs;
      a2 = 1 - alfa;
      if (tipo === 3) {
        b0 = (1 + cs) / 2;
        b1 = -(1 + cs);
        b2 = b0;
      } else if (tipo === 4) {
        b0 = (1 - cs) / 2;
        b1 = 1 - cs;
        b2 = b0;
      } else {
        b0 = 1;
        b1 = -2 * cs;
        b2 = 1;
      }
    }
    c[0] = b0 / a0;
    c[1] = b1 / a0;
    c[2] = b2 / a0;
    c[3] = a1 / a0;
    c[4] = a2 / a0;
    return c;
  };
  const magnitud2 = (c, frec, fm) => {
    const w = 2 * Math.PI * frec / fm;
    const c1 = Math.cos(w);
    const c2 = Math.cos(2 * w);
    const num = c[0] * c[0] + c[1] * c[1] + c[2] * c[2] + 2 * (c[0] * c[1] + c[1] * c[2]) * c1 + 2 * c[0] * c[2] * c2;
    const den = 1 + c[3] * c[3] + c[4] * c[4] + 2 * (c[3] + c[3] * c[4]) * c1 + 2 * c[4] * c2;
    return 10 * Math.log10(Math.max(1e-12, num / Math.max(1e-12, den)));
  };
  return { TIPOS: TIPOS2, PENDIENTES: PENDIENTES2, conGanancia: conGanancia2, esCorte: esCorte2, etapas: etapas2, qEtapa: qEtapa2, coefs: coefs2, magnitud: magnitud2 };
}
var BANDAS = 8;
var FRECUENCIAS = [30, 100, 250, 600, 1500, 3500, 8e3, 16e3];

// ../../wam/ecualizador/procesador.js
function dspEq(moduleId, nucleoEq2) {
  const ambito = globalThis.webAudioModules.getModuleScope(moduleId);
  const { coefs: coefs2, etapas: etapas2, qEtapa: qEtapa2 } = nucleoEq2();
  const MAX = 4;
  ambito.pzCrearEq = (fm, bandas) => {
    const c = [];
    for (let i = 0; i < bandas * MAX; i++) c.push(new Float64Array(5));
    const activa = new Uint8Array(bandas);
    const cuantas = new Uint8Array(bandas).fill(1);
    const puesto = new Float64Array(bandas * 5).fill(NaN);
    const z = new Float64Array(bandas * MAX * 4);
    const poner = (b, encendida, tipo, frec, gan, q, pend) => {
      if (!encendida) {
        activa[b] = 0;
        return;
      }
      const n = etapas2(tipo, pend);
      if (!activa[b] || n !== cuantas[b]) z.fill(0, b * MAX * 4, (b + 1) * MAX * 4);
      activa[b] = 1;
      const k = b * 5;
      if (puesto[k] === tipo && puesto[k + 1] === frec && puesto[k + 2] === gan && puesto[k + 3] === q && puesto[k + 4] === n) return;
      puesto[k] = tipo;
      puesto[k + 1] = frec;
      puesto[k + 2] = gan;
      puesto[k + 3] = q;
      puesto[k + 4] = n;
      cuantas[b] = n;
      for (let s = 0; s < n; s++) coefs2(c[b * MAX + s], tipo, frec, gan, qEtapa2(q, s, n), fm);
    };
    const procesar = (eI, eD, sI, sD, desde, hasta, gan) => {
      for (let i = desde; i < hasta; i++) {
        sI[i] = eI[i];
        sD[i] = eD[i];
      }
      for (let e = 0; e < bandas * MAX; e++) {
        const b = e / MAX | 0;
        if (!activa[b] || e - b * MAX >= cuantas[b]) continue;
        const cb = c[e];
        const b0 = cb[0];
        const b1 = cb[1];
        const b2 = cb[2];
        const a1 = cb[3];
        const a2 = cb[4];
        const k = e * 4;
        let z1 = z[k];
        let z2 = z[k + 1];
        let y1 = z[k + 2];
        let y2 = z[k + 3];
        for (let i = desde; i < hasta; i++) {
          const x = sI[i];
          const y = b0 * x + z1;
          z1 = b1 * x - a1 * y + z2;
          z2 = b2 * x - a2 * y;
          sI[i] = y;
          const u = sD[i];
          const w = b0 * u + y1;
          y1 = b1 * u - a1 * w + y2;
          y2 = b2 * u - a2 * w;
          sD[i] = w;
        }
        z[k] = z1 > -1e-20 && z1 < 1e-20 ? 0 : z1;
        z[k + 1] = z2 > -1e-20 && z2 < 1e-20 ? 0 : z2;
        z[k + 2] = y1 > -1e-20 && y1 < 1e-20 ? 0 : y1;
        z[k + 3] = y2 > -1e-20 && y2 < 1e-20 ? 0 : y2;
      }
      if (gan !== 1) {
        for (let i = desde; i < hasta; i++) {
          sI[i] *= gan;
          sD[i] *= gan;
        }
      }
    };
    return { poner, procesar };
  };
}
function procesadorEq(moduleId, nucleoEq2) {
  const ambito = globalThis.webAudioModules.getModuleScope(moduleId);
  const { WamProcessor, WamParameterInfo, pzCrearEq } = ambito;
  const { TIPOS: TIPOS2, PENDIENTES: PENDIENTES2 } = nucleoEq2();
  const BANDAS2 = 8;
  const FRECUENCIAS2 = [30, 100, 250, 600, 1500, 3500, 8e3, 16e3];
  class ProcesadorEq extends WamProcessor {
    constructor(options) {
      super(options);
      this._dsp = pzCrearEq(sampleRate, BANDAS2);
      this._cero = new Float32Array(128);
      this._ids = [];
      for (let b = 1; b <= BANDAS2; b++) this._ids.push([`b${b}on`, `b${b}tipo`, `b${b}frec`, `b${b}gan`, `b${b}q`, `b${b}pend`]);
    }
    _generateWamParameterInfo() {
      const info = {};
      const f = (id, label, defaultValue, minValue, maxValue, units) => {
        info[id] = new WamParameterInfo(id, { type: "float", label, defaultValue, minValue, maxValue, units });
      };
      for (let b = 1; b <= BANDAS2; b++) {
        info[`b${b}on`] = new WamParameterInfo(`b${b}on`, { type: "boolean", label: `Banda ${b}`, defaultValue: 0 });
        info[`b${b}tipo`] = new WamParameterInfo(`b${b}tipo`, { type: "choice", label: `Banda ${b}: tipo`, defaultValue: 0, choices: TIPOS2 });
        f(`b${b}frec`, `Banda ${b}: frecuencia`, FRECUENCIAS2[b - 1], 20, 2e4, "Hz");
        f(`b${b}gan`, `Banda ${b}: ganancia`, 0, -24, 24, "dB");
        f(`b${b}q`, `Banda ${b}: Q`, 1, 0.1, 18, "");
        info[`b${b}pend`] = new WamParameterInfo(`b${b}pend`, { type: "choice", label: `Banda ${b}: pendiente del corte`, defaultValue: 0, choices: PENDIENTES2 });
      }
      f("salida", "Salida", 0, -24, 24, "dB");
      return info;
    }
    _process(desde, hasta, inputs, outputs) {
      const sal = outputs[0];
      if (!sal || !sal.length) return;
      const ent = inputs[0];
      const eI = ent && ent[0] ? ent[0] : this._cero;
      const eD = ent && ent[1] ? ent[1] : eI;
      const I = this._parameterInterpolators;
      for (let b = 0; b < BANDAS2; b++) {
        const id = this._ids[b];
        this._dsp.poner(
          b,
          I[id[0]].values[desde] >= 0.5,
          Math.round(I[id[1]].values[desde]),
          I[id[2]].values[desde],
          I[id[3]].values[desde],
          I[id[4]].values[desde],
          Math.round(I[id[5]].values[desde])
        );
      }
      const db = I.salida.values[desde];
      this._dsp.procesar(eI, eD, sal[0], sal[1] || sal[0], desde, hasta, db === 0 ? 1 : 10 ** (db / 20));
      const copia = outputs[1] && outputs[1][0];
      if (copia) for (let i = desde; i < hasta; i++) copia[i] = 0.5 * (eI[i] + eD[i]);
    }
  }
  try {
    registerProcessor(moduleId, ProcesadorEq);
  } catch (e) {
  }
}

// ../../wam/comun/controles.js
var POR_DEFECTO = {
  fondo: "#dcdcdc",
  tinta: "#1a1a1a",
  tinta2: "#5c5c5c",
  borde: "#9a9a9a",
  pantalla: "#f4f4f4",
  acento: "#ff8a00",
  nivel: "#4a9a4a",
  reduccion: "#d23c3c",
  traza: "#bdbdbd"
};
var v = (nombre) => `var(--pzw-${nombre},${POR_DEFECTO[nombre]})`;
var PUESTAS = /* @__PURE__ */ new WeakMap();
function leerColor(texto) {
  const m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)$/.exec(String(texto || "").trim());
  if (!m) return null;
  const a = m[4] === void 0 ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
  return [Number(m[1]), Number(m[2]), Number(m[3]), a];
}
var mezclar = (a, b, t2) => `rgb(${[0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t2)).join(",")})`;
var brillo = (c) => {
  const f = (x) => {
    const u = x / 255;
    return u <= 0.03928 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
};
function deducirColores(tinta, fondo) {
  const lt = brillo(tinta);
  const lf = brillo(fondo);
  if ((Math.max(lt, lf) + 0.05) / (Math.min(lt, lf) + 0.05) < 3) return null;
  const claro = lf > lt;
  return {
    fondo: mezclar(fondo, fondo, 0),
    tinta: mezclar(tinta, tinta, 0),
    tinta2: mezclar(tinta, fondo, 0.38),
    borde: mezclar(tinta, fondo, 0.6),
    pantalla: claro ? mezclar(fondo, [255, 255, 255], 0.55) : mezclar(fondo, [0, 0, 0], 0.35),
    traza: mezclar(tinta, fondo, 0.72)
  };
}
function seguirTema(caja) {
  const padre = caja.parentElement;
  if (!padre) return;
  const antes = PUESTAS.get(caja) || {};
  for (const k of Object.keys(antes)) caja.style.removeProperty(k);
  const cs = getComputedStyle(padre);
  let fondo = null;
  for (let e = padre; e && !fondo; e = e.parentElement) {
    const c = leerColor(getComputedStyle(e).backgroundColor);
    if (c && c[3] > 0.5) fondo = c;
  }
  const tinta = leerColor(cs.color);
  const nuevas = {};
  const poner = (nombre, valor) => {
    if (!valor || cs.getPropertyValue("--pzw-" + nombre).trim()) return;
    nuevas["--pzw-" + nombre] = valor;
  };
  const deducidos = fondo && tinta ? deducirColores(tinta, fondo) : null;
  if (deducidos) for (const k of Object.keys(deducidos)) poner(k, deducidos[k]);
  const acento = cs.getPropertyValue("--pz-acento").trim() || (cs.accentColor && cs.accentColor !== "auto" ? cs.accentColor : "");
  poner("acento", acento);
  if (cs.fontFamily) poner("letra", cs.fontFamily);
  for (const k of Object.keys(nuevas)) caja.style.setProperty(k, nuevas[k]);
  PUESTAS.set(caja, nuevas);
}
function coloresDe(el2) {
  const seguir = () => {
    try {
      seguirTema(el2);
    } catch (e) {
    }
  };
  if (el2.parentElement) seguir();
  else setTimeout(seguir, 60);
  const cs = getComputedStyle(el2);
  const c = {};
  for (const k of Object.keys(POR_DEFECTO)) c[k] = cs.getPropertyValue("--pzw-" + k).trim() || POR_DEFECTO[k];
  return c;
}
var menos = (texto) => String(texto).replace("-", "\u2212");
var numero = (x, decimales) => menos(x.toFixed(decimales));
function el(etiqueta, css, texto) {
  const e = document.createElement(etiqueta);
  if (css) e.style.cssText = css;
  if (texto !== void 0) e.textContent = texto;
  return e;
}
function lienzo(ancho, alto) {
  const c = document.createElement("canvas");
  const d = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
  c.width = Math.round(ancho * d);
  c.height = Math.round(alto * d);
  c.style.cssText = `width:${ancho}px;height:${alto}px;display:block;flex:none;`;
  const g = c.getContext("2d");
  g.scale(d, d);
  return { c, g, ancho, alto };
}
function arrastrable(e, { leer, escribir, porDefecto, alAgarrar }) {
  e.tabIndex = 0;
  e.style.touchAction = "none";
  e.style.cursor = "ns-resize";
  e.style.outline = "none";
  let y0 = 0;
  let t0 = 0;
  let agarrado = false;
  const fijar = (t2) => escribir(Math.min(1, Math.max(0, t2)));
  e.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0) return;
    agarrado = true;
    alAgarrar(true);
    y0 = ev.clientY;
    t0 = leer();
    try {
      e.setPointerCapture(ev.pointerId);
    } catch (err) {
    }
    ev.preventDefault();
    e.focus();
  });
  e.addEventListener("pointermove", (ev) => {
    if (!agarrado) return;
    fijar(t0 + (y0 - ev.clientY) / (ev.shiftKey ? 800 : 160));
  });
  const soltar = () => {
    if (!agarrado) return;
    agarrado = false;
    alAgarrar(false);
  };
  e.addEventListener("pointerup", soltar);
  e.addEventListener("pointercancel", soltar);
  e.addEventListener("dblclick", () => fijar(porDefecto()));
  e.addEventListener(
    "wheel",
    (ev) => {
      ev.preventDefault();
      fijar(leer() + (ev.deltaY < 0 ? 1 : -1) * (ev.shiftKey ? 4e-3 : 0.02));
    },
    { passive: false }
  );
  e.addEventListener("keydown", (ev) => {
    const paso = ev.shiftKey ? 2e-3 : 0.01;
    if (ev.key === "ArrowUp" || ev.key === "ArrowRight") fijar(leer() + paso);
    else if (ev.key === "ArrowDown" || ev.key === "ArrowLeft") fijar(leer() - paso);
    else return;
    ev.preventDefault();
  });
}
function escala({ min, max, paso, log }) {
  const aT = (x) => log ? Math.log(x / min) / Math.log(max / min) : (x - min) / (max - min);
  const deT = (t2) => {
    const x = log ? min * (max / min) ** t2 : min + t2 * (max - min);
    const p = log ? Math.min(paso, 10 ** Math.floor(Math.log10(Math.max(x, min) / 20))) || paso : paso;
    return Math.min(max, Math.max(min, Math.round(x / p) * p));
  };
  return { aT, deT };
}
function perilla(o) {
  const { aT, deT } = escala(o);
  let valor = o.porDefecto;
  let agarrada = false;
  const NS = "http://www.w3.org/2000/svg";
  const caja = el("div", "display:flex;flex-direction:column;align-items:center;gap:1px;min-width:0;");
  const nombre = el("div", `color:${v("tinta2")};font-size:11px;white-space:nowrap;`, o.nombre);
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 40 40");
  svg.setAttribute("width", "40");
  svg.setAttribute("height", "40");
  svg.setAttribute("role", "slider");
  svg.setAttribute("aria-label", o.nombre);
  const trazo = (css) => {
    const p = document.createElementNS(NS, "path");
    p.setAttribute("fill", "none");
    p.setAttribute("stroke-width", "3");
    p.style.cssText = css;
    svg.append(p);
    return p;
  };
  const R = 15;
  const punto = (grados) => {
    const a = grados * Math.PI / 180;
    return [20 + R * Math.cos(a), 20 + R * Math.sin(a)];
  };
  const arco = (t2) => {
    const [x0, y0] = punto(135);
    const [x1, y1] = punto(135 + 270 * t2);
    return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${R} ${R} 0 ${270 * t2 > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
  };
  trazo(`stroke:${v("traza")}`).setAttribute("d", arco(1));
  const lleno = trazo(`stroke:${v("acento")}`);
  const aguja = document.createElementNS(NS, "line");
  aguja.setAttribute("x1", "20");
  aguja.setAttribute("y1", "20");
  aguja.setAttribute("stroke-width", "2");
  aguja.style.cssText = `stroke:${v("tinta")}`;
  svg.append(aguja);
  const texto = el("div", "font-size:11px;white-space:nowrap;font-variant-numeric:tabular-nums;");
  const pintar = () => {
    const t2 = Math.min(1, Math.max(0, aT(valor)));
    lleno.setAttribute("d", t2 > 1e-3 ? arco(t2) : "");
    const [x, y] = punto(135 + 270 * t2);
    aguja.setAttribute("x2", x.toFixed(2));
    aguja.setAttribute("y2", y.toFixed(2));
    texto.textContent = o.formato(valor);
    svg.setAttribute("aria-valuetext", texto.textContent);
  };
  arrastrable(svg, {
    leer: () => aT(valor),
    escribir: (t2) => {
      const nuevo = deT(t2);
      if (nuevo === valor) return;
      valor = nuevo;
      pintar();
      o.alCambiar(valor);
    },
    porDefecto: () => aT(o.porDefecto),
    alAgarrar: (si) => {
      agarrada = si;
    }
  });
  svg.addEventListener("focus", () => svg.style.filter = "brightness(0.85)");
  svg.addEventListener("blur", () => svg.style.filter = "");
  caja.append(nombre, svg, texto);
  pintar();
  return {
    el: caja,
    poner: (x) => {
      valor = x;
      pintar();
    },
    agarrada: () => agarrada
  };
}
function interruptor(o) {
  let puesto = !!o.porDefecto;
  const b = el(
    "button",
    `display:inline-flex;align-items:center;gap:7px;padding:0;border:0;background:none;color:inherit;font:inherit;font-weight:bold;font-size:13px;cursor:pointer;`
  );
  b.type = "button";
  b.setAttribute("role", "switch");
  const luz = el("span", `width:12px;height:12px;box-sizing:border-box;border:1px solid ${v("borde")};flex:none;`);
  b.append(luz, o.nombre);
  const pintar = () => {
    luz.style.background = puesto ? v("acento") : v("pantalla");
    b.setAttribute("aria-checked", String(puesto));
  };
  b.addEventListener("click", () => {
    puesto = !puesto;
    pintar();
    o.alCambiar(puesto);
  });
  pintar();
  return {
    el: b,
    poner: (x) => {
      puesto = !!x;
      pintar();
    },
    agarrada: () => false,
    puesto: () => puesto
  };
}
function elegidor(o) {
  const s = el(
    "select",
    `font:inherit;color:${v("tinta")};background:${v("pantalla")};border:1px solid ${v("borde")};border-radius:0;padding:1px 2px;max-width:100%;`
  );
  s.setAttribute("aria-label", o.nombre);
  o.opciones.forEach((texto, i) => {
    const op = document.createElement("option");
    op.value = String(i);
    op.textContent = texto;
    s.append(op);
  });
  s.addEventListener("change", () => o.alCambiar(Number(s.value)));
  return {
    el: s,
    poner: (i) => {
      s.value = String(i);
    },
    agarrada: () => document.activeElement === s
  };
}

// ../../wam/comun/idiomas.js
var IDIOMAS = ["EN", "PT", "FR", "EU", "RU", "JA", "KO", "ZH", "TH"];
var TEXTOS = {
  // --- los plugins
  Filtro: ["Filter", "Filtro", "Filtre", "Iragazkia", "\u0424\u0438\u043B\u044C\u0442\u0440", "\u30D5\u30A3\u30EB\u30BF\u30FC", "\uD544\uD130", "\u6EE4\u6CE2\u5668", "\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C"],
  Chorus: ["Chorus", "Chorus", "Chorus", "Chorus", "\u0425\u043E\u0440\u0443\u0441", "\u30B3\u30FC\u30E9\u30B9", "\uCF54\uB7EC\uC2A4", "\u5408\u5531", "\u0E04\u0E2D\u0E23\u0E31\u0E2A"],
  Flanger: ["Flanger", "Flanger", "Flanger", "Flanger", "\u0424\u043B\u044D\u043D\u0434\u0436\u0435\u0440", "\u30D5\u30E9\u30F3\u30B8\u30E3\u30FC", "\uD50C\uB79C\uC800", "\u9576\u8FB9", "\u0E41\u0E1F\u0E25\u0E19\u0E40\u0E08\u0E2D\u0E23\u0E4C"],
  Phaser: ["Phaser", "Phaser", "Phaser", "Phaser", "\u0424\u044D\u0439\u0437\u0435\u0440", "\u30D5\u30A7\u30A4\u30B6\u30FC", "\uD398\uC774\uC800", "\u79FB\u76F8", "\u0E40\u0E1F\u0E2A\u0E40\u0E0B\u0E2D\u0E23\u0E4C"],
  Tr\u00E9molo: ["Tremolo", "Tr\xEAmolo", "Tr\xE9molo", "Tremoloa", "\u0422\u0440\u0435\u043C\u043E\u043B\u043E", "\u30C8\u30EC\u30E2\u30ED", "\uD2B8\uB808\uBAB0\uB85C", "\u98A4\u97F3", "\u0E40\u0E17\u0E23\u0E42\u0E21\u0E42\u0E25"],
  Ecualizador: ["Equalizer", "Equalizador", "\xC9galiseur", "Ekualizadorea", "\u042D\u043A\u0432\u0430\u043B\u0430\u0439\u0437\u0435\u0440", "\u30A4\u30B3\u30E9\u30A4\u30B6\u30FC", "\uC774\uD004\uB77C\uC774\uC800", "\u5747\u8861\u5668", "\u0E2D\u0E35\u0E04\u0E27\u0E2D\u0E44\u0E25\u0E40\u0E0B\u0E2D\u0E23\u0E4C"],
  Compresor: ["Compressor", "Compressor", "Compresseur", "Konpresorea", "\u041A\u043E\u043C\u043F\u0440\u0435\u0441\u0441\u043E\u0440", "\u30B3\u30F3\u30D7\u30EC\u30C3\u30B5\u30FC", "\uCEF4\uD504\uB808\uC11C", "\u538B\u7F29\u5668", "\u0E04\u0E2D\u0E21\u0E40\u0E1E\u0E23\u0E2A\u0E40\u0E0B\u0E2D\u0E23\u0E4C"],
  Limitador: ["Limiter", "Limitador", "Limiteur", "Mugatzailea", "\u041B\u0438\u043C\u0438\u0442\u0435\u0440", "\u30EA\u30DF\u30C3\u30BF\u30FC", "\uB9AC\uBBF8\uD130", "\u9650\u5236\u5668", "\u0E25\u0E34\u0E21\u0E34\u0E15\u0E40\u0E15\u0E2D\u0E23\u0E4C"],
  // --- los presets del sampler (2026-11-26)
  Preset: ["Preset", "Predefini\xE7\xE3o", "Pr\xE9r\xE9glage", "Aurrezarpena", "\u041F\u0440\u0435\u0441\u0435\u0442", "\u30D7\u30EA\u30BB\u30C3\u30C8", "\uD504\uB9AC\uC14B", "\u9884\u8BBE", "\u0E1E\u0E23\u0E35\u0E40\u0E0B\u0E47\u0E15"],
  "Nombre del preset": ["Preset name", "Nome da predefini\xE7\xE3o", "Nom du pr\xE9r\xE9glage", "Aurrezarpenaren izena", "\u0418\u043C\u044F \u043F\u0440\u0435\u0441\u0435\u0442\u0430", "\u30D7\u30EA\u30BB\u30C3\u30C8\u540D", "\uD504\uB9AC\uC14B \uC774\uB984", "\u9884\u8BBE\u540D\u79F0", "\u0E0A\u0E37\u0E48\u0E2D\u0E1E\u0E23\u0E35\u0E40\u0E0B\u0E47\u0E15"],
  "De f\xE1brica": ["Factory", "De f\xE1brica", "D\u2019usine", "Fabrikakoak", "\u0417\u0430\u0432\u043E\u0434\u0441\u043A\u0438\u0435", "\u30D5\u30A1\u30AF\u30C8\u30EA\u30FC", "\uAE30\uBCF8 \uC81C\uACF5", "\u51FA\u5382", "\u0E08\u0E32\u0E01\u0E42\u0E23\u0E07\u0E07\u0E32\u0E19"],
  Guardar: ["Save", "Salvar", "Enregistrer", "Gorde", "\u0421\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C", "\u4FDD\u5B58", "\uC800\uC7A5", "\u4FDD\u5B58", "\u0E1A\u0E31\u0E19\u0E17\u0E36\u0E01"],
  Borrar: ["Delete", "Apagar", "Supprimer", "Ezabatu", "\u0423\u0434\u0430\u043B\u0438\u0442\u044C", "\u524A\u9664", "\uC0AD\uC81C", "\u5220\u9664", "\u0E25\u0E1A"],
  "Bajar archivo": ["Download file", "Baixar arquivo", "T\xE9l\xE9charger le fichier", "Deskargatu fitxategia", "\u0421\u043A\u0430\u0447\u0430\u0442\u044C \u0444\u0430\u0439\u043B", "\u30D5\u30A1\u30A4\u30EB\u3092\u30C0\u30A6\u30F3\u30ED\u30FC\u30C9", "\uD30C\uC77C \uB0B4\uB824\uBC1B\uAE30", "\u4E0B\u8F7D\u6587\u4EF6", "\u0E14\u0E32\u0E27\u0E19\u0E4C\u0E42\u0E2B\u0E25\u0E14\u0E44\u0E1F\u0E25\u0E4C"],
  "Subir archivo": ["Upload file", "Enviar arquivo", "Importer un fichier", "Igo fitxategia", "\u0417\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044C \u0444\u0430\u0439\u043B", "\u30D5\u30A1\u30A4\u30EB\u3092\u8AAD\u307F\u8FBC\u3080", "\uD30C\uC77C \uC62C\uB9AC\uAE30", "\u4E0A\u4F20\u6587\u4EF6", "\u0E2D\u0E31\u0E1B\u0E42\u0E2B\u0E25\u0E14\u0E44\u0E1F\u0E25\u0E4C"],
  "En la caja": ["In the drum machine", "Na caixa de ritmos", "Dans la bo\xEEte \xE0 rythmes", "Kutxan", "\u0412 \u0434\u0440\u0430\u043C-\u043C\u0430\u0448\u0438\u043D\u0435", "\u30EA\u30BA\u30E0\u30DC\u30C3\u30AF\u30B9\u5185", "\uB4DC\uB7FC \uBA38\uC2E0\uC5D0", "\u5728\u9F13\u673A\u91CC", "\u0E43\u0E19\u0E01\u0E25\u0E48\u0E2D\u0E07\u0E08\u0E31\u0E07\u0E2B\u0E27\u0E30"],
  "En este navegador": ["In this browser", "Neste navegador", "Dans ce navigateur", "Nabigatzaile honetan", "\u0412 \u044D\u0442\u043E\u043C \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0435", "\u3053\u306E\u30D6\u30E9\u30A6\u30B6", "\uC774 \uBE0C\uB77C\uC6B0\uC800\uC5D0", "\u5728\u6B64\u6D4F\u89C8\u5668", "\u0E43\u0E19\u0E40\u0E1A\u0E23\u0E32\u0E27\u0E4C\u0E40\u0E0B\u0E2D\u0E23\u0E4C\u0E19\u0E35\u0E49"],
  "Guardar en la caja": ["Save in the drum machine", "Salvar na caixa", "Enregistrer dans la bo\xEEte", "Gorde kutxan", "\u0421\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u0432 \u0434\u0440\u0430\u043C-\u043C\u0430\u0448\u0438\u043D\u0435", "\u30EA\u30BA\u30E0\u30DC\u30C3\u30AF\u30B9\u306B\u4FDD\u5B58", "\uB4DC\uB7FC \uBA38\uC2E0\uC5D0 \uC800\uC7A5", "\u5B58\u5230\u9F13\u673A", "\u0E1A\u0E31\u0E19\u0E17\u0E36\u0E01\u0E43\u0E19\u0E01\u0E25\u0E48\u0E2D\u0E07\u0E08\u0E31\u0E07\u0E2B\u0E27\u0E30"],
  "Guardado en la caja": ["Saved in the drum machine", "Salvo na caixa", "Enregistr\xE9 dans la bo\xEEte", "Kutxan gordeta", "\u0421\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u043E \u0432 \u0434\u0440\u0430\u043C-\u043C\u0430\u0448\u0438\u043D\u0435", "\u30EA\u30BA\u30E0\u30DC\u30C3\u30AF\u30B9\u306B\u4FDD\u5B58\u3057\u307E\u3057\u305F", "\uB4DC\uB7FC \uBA38\uC2E0\uC5D0 \uC800\uC7A5\uB428", "\u5DF2\u5B58\u5230\u9F13\u673A", "\u0E1A\u0E31\u0E19\u0E17\u0E36\u0E01\u0E43\u0E19\u0E01\u0E25\u0E48\u0E2D\u0E07\u0E08\u0E31\u0E07\u0E2B\u0E27\u0E30\u0E41\u0E25\u0E49\u0E27"],
  "No se pudo guardar en la caja": ["Could not save in the drum machine", "N\xE3o foi poss\xEDvel salvar na caixa", "Impossible d\u2019enregistrer dans la bo\xEEte", "Ezin izan da kutxan gorde", "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u0432 \u0434\u0440\u0430\u043C-\u043C\u0430\u0448\u0438\u043D\u0435", "\u30EA\u30BA\u30E0\u30DC\u30C3\u30AF\u30B9\u306B\u4FDD\u5B58\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F", "\uB4DC\uB7FC \uBA38\uC2E0\uC5D0 \uC800\uC7A5\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4", "\u65E0\u6CD5\u5B58\u5230\u9F13\u673A", "\u0E1A\u0E31\u0E19\u0E17\u0E36\u0E01\u0E43\u0E19\u0E01\u0E25\u0E48\u0E2D\u0E07\u0E08\u0E31\u0E07\u0E2B\u0E27\u0E30\u0E44\u0E21\u0E48\u0E44\u0E14\u0E49"],
  "Guardado en este navegador": ["Saved in this browser", "Salvo neste navegador", "Enregistr\xE9 dans ce navigateur", "Nabigatzaile honetan gordeta", "\u0421\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u043E \u0432 \u044D\u0442\u043E\u043C \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0435", "\u3053\u306E\u30D6\u30E9\u30A6\u30B6\u306B\u4FDD\u5B58\u3057\u307E\u3057\u305F", "\uC774 \uBE0C\uB77C\uC6B0\uC800\uC5D0 \uC800\uC7A5\uB428", "\u5DF2\u4FDD\u5B58\u5728\u6B64\u6D4F\u89C8\u5668", "\u0E1A\u0E31\u0E19\u0E17\u0E36\u0E01\u0E43\u0E19\u0E40\u0E1A\u0E23\u0E32\u0E27\u0E4C\u0E40\u0E0B\u0E2D\u0E23\u0E4C\u0E19\u0E35\u0E49\u0E41\u0E25\u0E49\u0E27"],
  "Este navegador no deja guardar": ["This browser does not allow saving", "Este navegador n\xE3o permite salvar", "Ce navigateur ne permet pas d\u2019enregistrer", "Nabigatzaile honek ez du gordetzen uzten", "\u042D\u0442\u043E\u0442 \u0431\u0440\u0430\u0443\u0437\u0435\u0440 \u043D\u0435 \u043F\u043E\u0437\u0432\u043E\u043B\u044F\u0435\u0442 \u0441\u043E\u0445\u0440\u0430\u043D\u044F\u0442\u044C", "\u3053\u306E\u30D6\u30E9\u30A6\u30B6\u3067\u306F\u4FDD\u5B58\u3067\u304D\u307E\u305B\u3093", "\uC774 \uBE0C\uB77C\uC6B0\uC800\uC5D0\uC11C\uB294 \uC800\uC7A5\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4", "\u6B64\u6D4F\u89C8\u5668\u4E0D\u5141\u8BB8\u4FDD\u5B58", "\u0E40\u0E1A\u0E23\u0E32\u0E27\u0E4C\u0E40\u0E0B\u0E2D\u0E23\u0E4C\u0E19\u0E35\u0E49\u0E44\u0E21\u0E48\u0E2D\u0E19\u0E38\u0E0D\u0E32\u0E15\u0E43\u0E2B\u0E49\u0E1A\u0E31\u0E19\u0E17\u0E36\u0E01"],
  "Falta el nombre del preset": ["The preset needs a name", "Falta o nome da predefini\xE7\xE3o", "Il manque le nom du pr\xE9r\xE9glage", "Aurrezarpenaren izena falta da", "\u041D\u0443\u0436\u043D\u043E \u0438\u043C\u044F \u043F\u0440\u0435\u0441\u0435\u0442\u0430", "\u30D7\u30EA\u30BB\u30C3\u30C8\u540D\u304C\u3042\u308A\u307E\u305B\u3093", "\uD504\uB9AC\uC14B \uC774\uB984\uC774 \uC5C6\uC2B5\uB2C8\uB2E4", "\u7F3A\u5C11\u9884\u8BBE\u540D\u79F0", "\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E21\u0E35\u0E0A\u0E37\u0E48\u0E2D\u0E1E\u0E23\u0E35\u0E40\u0E0B\u0E47\u0E15"],
  "Ese archivo no es un preset del sampler": ["That file is not a sampler preset", "Esse arquivo n\xE3o \xE9 uma predefini\xE7\xE3o do sampler", "Ce fichier n\u2019est pas un pr\xE9r\xE9glage du sampler", "Fitxategi hori ez da samplerraren aurrezarpen bat", "\u042D\u0442\u043E\u0442 \u0444\u0430\u0439\u043B \u043D\u0435 \u043F\u0440\u0435\u0441\u0435\u0442 \u0441\u044D\u043C\u043F\u043B\u0435\u0440\u0430", "\u305D\u306E\u30D5\u30A1\u30A4\u30EB\u306F\u30B5\u30F3\u30D7\u30E9\u30FC\u306E\u30D7\u30EA\u30BB\u30C3\u30C8\u3067\u306F\u3042\u308A\u307E\u305B\u3093", "\uADF8 \uD30C\uC77C\uC740 \uC0D8\uD50C\uB7EC \uD504\uB9AC\uC14B\uC774 \uC544\uB2D9\uB2C8\uB2E4", "\u8BE5\u6587\u4EF6\u4E0D\u662F\u91C7\u6837\u5668\u9884\u8BBE", "\u0E44\u0E1F\u0E25\u0E4C\u0E19\u0E31\u0E49\u0E19\u0E44\u0E21\u0E48\u0E43\u0E0A\u0E48\u0E1E\u0E23\u0E35\u0E40\u0E0B\u0E47\u0E15\u0E02\u0E2D\u0E07\u0E41\u0E0B\u0E21\u0E40\u0E1E\u0E25\u0E2D\u0E23\u0E4C"],
  "Los audios abiertos desde el computador no quedan en el preset": ["Audio opened from the computer is not kept in the preset", "Os \xE1udios abertos do computador n\xE3o ficam na predefini\xE7\xE3o", "Les sons ouverts depuis l\u2019ordinateur ne restent pas dans le pr\xE9r\xE9glage", "Ordenagailutik irekitako audioak ez dira aurrezarpenean gelditzen", "\u0410\u0443\u0434\u0438\u043E, \u043E\u0442\u043A\u0440\u044B\u0442\u043E\u0435 \u0441 \u043A\u043E\u043C\u043F\u044C\u044E\u0442\u0435\u0440\u0430, \u043D\u0435 \u0441\u043E\u0445\u0440\u0430\u043D\u044F\u0435\u0442\u0441\u044F \u0432 \u043F\u0440\u0435\u0441\u0435\u0442\u0435", "\u30B3\u30F3\u30D4\u30E5\u30FC\u30BF\u30FC\u304B\u3089\u958B\u3044\u305F\u97F3\u58F0\u306F\u30D7\u30EA\u30BB\u30C3\u30C8\u306B\u6B8B\u308A\u307E\u305B\u3093", "\uCEF4\uD4E8\uD130\uC5D0\uC11C \uC5F0 \uC624\uB514\uC624\uB294 \uD504\uB9AC\uC14B\uC5D0 \uB0A8\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4", "\u4ECE\u7535\u8111\u6253\u5F00\u7684\u97F3\u9891\u4E0D\u4F1A\u4FDD\u5B58\u5728\u9884\u8BBE\u4E2D", "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E17\u0E35\u0E48\u0E40\u0E1B\u0E34\u0E14\u0E08\u0E32\u0E01\u0E04\u0E2D\u0E21\u0E1E\u0E34\u0E27\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E08\u0E30\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E40\u0E01\u0E47\u0E1A\u0E43\u0E19\u0E1E\u0E23\u0E35\u0E40\u0E0B\u0E47\u0E15"],
  "Trutruka (ca\xF1er\xEDa de agua y cacho de vaca)": ["Trutruka (water pipe and cow horn)", "Trutruka (cano de \xE1gua e chifre de vaca)", "Trutruka (tuyau d\u2019eau et corne de vache)", "Trutruka (ur-hodia eta behi-adarra)", "\u0422\u0440\u0443\u0442\u0440\u0443\u043A\u0430 (\u0432\u043E\u0434\u043E\u043F\u0440\u043E\u0432\u043E\u0434\u043D\u0430\u044F \u0442\u0440\u0443\u0431\u0430 \u0438 \u043A\u043E\u0440\u043E\u0432\u0438\u0439 \u0440\u043E\u0433)", "\u30C8\u30A5\u30EB\u30C8\u30A5\u30EB\u30AB\uFF08\u6C34\u9053\u7BA1\u3068\u725B\u306E\u89D2\uFF09", "\uD2B8\uB8E8\uD2B8\uB8E8\uCE74 (\uC218\uB3C4\uAD00\uACFC \uC18C\uBFD4)", "trutruka\uFF08\u6C34\u7BA1\u4E0E\u725B\u89D2\uFF09", "\u0E15\u0E23\u0E39\u0E15\u0E23\u0E39\u0E01\u0E32 (\u0E17\u0E48\u0E2D\u0E1B\u0E23\u0E30\u0E1B\u0E32\u0E41\u0E25\u0E30\u0E40\u0E02\u0E32\u0E27\u0E31\u0E27)"],
  "Trutruka met\xE1lica": ["Metallic trutruka", "Trutruka met\xE1lica", "Trutruka m\xE9tallique", "Trutruka metalikoa", "\u041C\u0435\u0442\u0430\u043B\u043B\u0438\u0447\u0435\u0441\u043A\u0430\u044F \u0442\u0440\u0443\u0442\u0440\u0443\u043A\u0430", "\u91D1\u5C5E\u7684\u306A\u30C8\u30A5\u30EB\u30C8\u30A5\u30EB\u30AB", "\uAE08\uC18D\uC131 \uD2B8\uB8E8\uD2B8\uB8E8\uCE74", "\u91D1\u5C5E\u611F trutruka", "\u0E15\u0E23\u0E39\u0E15\u0E23\u0E39\u0E01\u0E32\u0E42\u0E25\u0E2B\u0E30"],
  "\xD1olki\xF1 de ca\xF1er\xEDa (gas y cacho de cabra)": ["\xD1olki\xF1, pipe (gas pipe and goat horn)", "\xD1olki\xF1 de cano (g\xE1s e chifre de cabra)", "\xD1olki\xF1 en tuyau (gaz et corne de ch\xE8vre)", "Hodizko \xF1olki\xF1a (gas-hodia eta ahuntz-adarra)", "\u041D\u044C\u043E\u043B\u044C\u043A\u0438\u043D\u044C \u0438\u0437 \u0442\u0440\u0443\u0431\u044B (\u0433\u0430\u0437\u043E\u0432\u0430\u044F \u0442\u0440\u0443\u0431\u0430 \u0438 \u043A\u043E\u0437\u0438\u0439 \u0440\u043E\u0433)", "\u30CB\u30E7\u30EB\u30AD\u30F3\u30FB\u7BA1\uFF08\u30AC\u30B9\u7BA1\u3068\u30E4\u30AE\u306E\u89D2\uFF09", "\uAD00 \uB1F0\uD0A8 (\uAC00\uC2A4\uAD00\uACFC \uC5FC\uC18C \uBFD4)", "\u7BA1\u5236 \xF1olki\xF1\uFF08\u71C3\u6C14\u7BA1\u4E0E\u5C71\u7F8A\u89D2\uFF09", "\u0E0D\u0E2D\u0E25\u0E01\u0E34\u0E0D\u0E17\u0E48\u0E2D (\u0E17\u0E48\u0E2D\u0E41\u0E01\u0E4A\u0E2A\u0E41\u0E25\u0E30\u0E40\u0E02\u0E32\u0E41\u0E1E\u0E30)"],
  "\xD1olki\xF1 de tallo (con cono de hoja)": ["\xD1olki\xF1, stalk (with leaf cone)", "\xD1olki\xF1 de talo (com cone de folha)", "\xD1olki\xF1 en tige (avec c\xF4ne de feuille)", "Zurtoinezko \xF1olki\xF1a (hosto-konoarekin)", "\u041D\u044C\u043E\u043B\u044C\u043A\u0438\u043D\u044C \u0438\u0437 \u0441\u0442\u0435\u0431\u043B\u044F (\u0441 \u043A\u043E\u043D\u0443\u0441\u043E\u043C \u0438\u0437 \u043B\u0438\u0441\u0442\u0430)", "\u30CB\u30E7\u30EB\u30AD\u30F3\u30FB\u830E\uFF08\u8449\u306E\u5186\u9310\u3064\u304D\uFF09", "\uC904\uAE30 \uB1F0\uD0A8 (\uC78E \uC6D0\uBFD4)", "\u830E\u5236 \xF1olki\xF1\uFF08\u5E26\u53F6\u5377\u9525\uFF09", "\u0E0D\u0E2D\u0E25\u0E01\u0E34\u0E0D\u0E25\u0E33\u0E15\u0E49\u0E19 (\u0E21\u0E35\u0E01\u0E23\u0E27\u0E22\u0E43\u0E1A\u0E44\u0E21\u0E49)"],
  // --- los parámetros
  Tipo: ["Type", "Tipo", "Type", "Mota", "\u0422\u0438\u043F", "\u30BF\u30A4\u30D7", "\uC720\uD615", "\u7C7B\u578B", "\u0E1B\u0E23\u0E30\u0E40\u0E20\u0E17"],
  Frecuencia: ["Frequency", "Frequ\xEAncia", "Fr\xE9quence", "Maiztasuna", "\u0427\u0430\u0441\u0442\u043E\u0442\u0430", "\u5468\u6CE2\u6570", "\uC8FC\uD30C\uC218", "\u9891\u7387", "\u0E04\u0E27\u0E32\u0E21\u0E16\u0E35\u0E48"],
  Resonancia: ["Resonance", "Resson\xE2ncia", "R\xE9sonance", "Erresonantzia", "\u0420\u0435\u0437\u043E\u043D\u0430\u043D\u0441", "\u30EC\u30BE\u30CA\u30F3\u30B9", "\uB808\uC870\uB10C\uC2A4", "\u5171\u632F", "\u0E40\u0E23\u0E42\u0E0B\u0E41\u0E19\u0E19\u0E0B\u0E4C"],
  Pendiente: ["Slope", "Inclina\xE7\xE3o", "Pente", "Malda", "\u041A\u0440\u0443\u0442\u0438\u0437\u043D\u0430", "\u30B9\u30ED\u30FC\u30D7", "\uAE30\uC6B8\uAE30", "\u659C\u7387", "\u0E04\u0E27\u0E32\u0E21\u0E0A\u0E31\u0E19"],
  Velocidad: ["Rate", "Velocidade", "Vitesse", "Abiadura", "\u0421\u043A\u043E\u0440\u043E\u0441\u0442\u044C", "\u901F\u3055", "\uC18D\uB3C4", "\u901F\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E40\u0E23\u0E47\u0E27"],
  Vaiv\u00E9n: ["Sweep", "Oscila\xE7\xE3o", "Balayage", "Kulunka", "\u041A\u0430\u0447\u0430\u043D\u0438\u0435", "\u63FA\u308C\u5E45", "\uD754\uB4E4\uB9BC", "\u6446\u52A8", "\u0E01\u0E32\u0E23\u0E41\u0E01\u0E27\u0E48\u0E07"],
  Mezcla: ["Mix", "Mistura", "M\xE9lange", "Nahasketa", "\u0421\u043C\u0435\u0441\u044C", "\u30DF\u30C3\u30AF\u30B9", "\uBBF9\uC2A4", "\u6DF7\u5408", "\u0E21\u0E34\u0E01\u0E0B\u0E4C"],
  Retardo: ["Delay", "Atraso", "Retard", "Atzerapena", "\u0417\u0430\u0434\u0435\u0440\u0436\u043A\u0430", "\u30C7\u30A3\u30EC\u30A4", "\uB51C\uB808\uC774", "\u5EF6\u8FDF", "\u0E14\u0E35\u0E40\u0E25\u0E22\u0E4C"],
  Realimentaci\u00F3n: ["Feedback", "Realimenta\xE7\xE3o", "R\xE9injection", "Atzeraelikadura", "\u041E\u0431\u0440\u0430\u0442\u043D\u0430\u044F \u0441\u0432\u044F\u0437\u044C", "\u30D5\u30A3\u30FC\u30C9\u30D0\u30C3\u30AF", "\uD53C\uB4DC\uBC31", "\u53CD\u9988", "\u0E1F\u0E35\u0E14\u0E41\u0E1A\u0E47\u0E01"],
  Ancho: ["Width", "Largura", "Largeur", "Zabalera", "\u0428\u0438\u0440\u0438\u043D\u0430", "\u5E45", "\uD3ED", "\u5BBD\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E01\u0E27\u0E49\u0E32\u0E07"],
  Centro: ["Center", "Centro", "Centre", "Erdigunea", "\u0426\u0435\u043D\u0442\u0440", "\u4E2D\u5FC3", "\uC911\uC2EC", "\u4E2D\u5FC3", "\u0E08\u0E38\u0E14\u0E01\u0E25\u0E32\u0E07"],
  Etapas: ["Stages", "Est\xE1gios", "\xC9tages", "Etapak", "\u0421\u0442\u0443\u043F\u0435\u043D\u0438", "\u6BB5\u6570", "\uB2E8\uACC4", "\u7EA7\u6570", "\u0E08\u0E33\u0E19\u0E27\u0E19\u0E02\u0E31\u0E49\u0E19"],
  Profundidad: ["Depth", "Profundidade", "Profondeur", "Sakonera", "\u0413\u043B\u0443\u0431\u0438\u043D\u0430", "\u6DF1\u3055", "\uAE4A\uC774", "\u6DF1\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E25\u0E36\u0E01"],
  Forma: ["Shape", "Forma", "Forme", "Forma", "\u0424\u043E\u0440\u043C\u0430", "\u6CE2\u5F62", "\uD30C\uD615", "\u6CE2\u5F62", "\u0E23\u0E39\u0E1B\u0E04\u0E25\u0E37\u0E48\u0E19"],
  "Entre orejas": ["Between ears", "Entre ouvidos", "Entre les oreilles", "Belarrien artean", "\u041C\u0435\u0436\u0434\u0443 \u0443\u0448\u0430\u043C\u0438", "\u5DE6\u53F3\u306E\u4F4D\u76F8", "\uC88C\uC6B0 \uC704\uC0C1", "\u5DE6\u53F3\u76F8\u4F4D", "\u0E23\u0E30\u0E2B\u0E27\u0E48\u0E32\u0E07\u0E2B\u0E39\u0E0B\u0E49\u0E32\u0E22\u0E02\u0E27\u0E32"],
  Umbral: ["Threshold", "Limiar", "Seuil", "Atalasea", "\u041F\u043E\u0440\u043E\u0433", "\u30B9\u30EC\u30C3\u30B7\u30E7\u30EB\u30C9", "\uC2A4\uB808\uC204\uB4DC", "\u9608\u503C", "\u0E40\u0E17\u0E23\u0E0A\u0E42\u0E2E\u0E25\u0E14\u0E4C"],
  Raz\u00F3n: ["Ratio", "Raz\xE3o", "Ratio", "Erlazioa", "\u0421\u043E\u043E\u0442\u043D\u043E\u0448\u0435\u043D\u0438\u0435", "\u30EC\u30B7\u30AA", "\uBE44\uC728", "\u6BD4\u7387", "\u0E2D\u0E31\u0E15\u0E23\u0E32\u0E2A\u0E48\u0E27\u0E19"],
  Ataque: ["Attack", "Ataque", "Attaque", "Erasoa", "\u0410\u0442\u0430\u043A\u0430", "\u30A2\u30BF\u30C3\u30AF", "\uC5B4\uD0DD", "\u542F\u52A8", "\u0E41\u0E2D\u0E17\u0E41\u0E17\u0E04"],
  Relajaci\u00F3n: ["Release", "Libera\xE7\xE3o", "Rel\xE2chement", "Askatzea", "\u0412\u043E\u0441\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u0435", "\u30EA\u30EA\u30FC\u30B9", "\uB9B4\uB9AC\uC2A4", "\u91CA\u653E", "\u0E23\u0E35\u0E25\u0E35\u0E2A"],
  Rodilla: ["Knee", "Joelho", "Genou", "Belauna", "\u041A\u043E\u043B\u0435\u043D\u043E", "\u30CB\u30FC", "\uB2C8", "\u62D0\u70B9", "\u0E19\u0E35"],
  Ganancia: ["Gain", "Ganho", "Gain", "Irabazia", "\u0423\u0441\u0438\u043B\u0435\u043D\u0438\u0435", "\u30B2\u30A4\u30F3", "\uAC8C\uC778", "\u589E\u76CA", "\u0E40\u0E01\u0E19"],
  Techo: ["Ceiling", "Teto", "Plafond", "Sabaia", "\u041F\u043E\u0442\u043E\u043B\u043E\u043A", "\u30B7\u30FC\u30EA\u30F3\u30B0", "\uC2E4\uB9C1", "\u4E0A\u9650", "\u0E40\u0E1E\u0E14\u0E32\u0E19"],
  Salida: ["Output", "Sa\xEDda", "Sortie", "Irteera", "\u0412\u044B\u0445\u043E\u0434", "\u51FA\u529B", "\uCD9C\uB825", "\u8F93\u51FA", "\u0E40\u0E2D\u0E32\u0E15\u0E4C\u0E1E\u0E38\u0E15"],
  Encendida: ["On", "Ligada", "Activ\xE9e", "Piztuta", "\u0412\u043A\u043B\u044E\u0447\u0435\u043D\u0430", "\u30AA\u30F3", "\uCF1C\uC9D0", "\u5F00\u542F", "\u0E40\u0E1B\u0E34\u0E14"],
  "Tipo de banda": ["Band type", "Tipo de banda", "Type de bande", "Banda mota", "\u0422\u0438\u043F \u043F\u043E\u043B\u043E\u0441\u044B", "\u30D0\u30F3\u30C9\u306E\u7A2E\u985E", "\uBC34\uB4DC \uC720\uD615", "\u9891\u6BB5\u7C7B\u578B", "\u0E1B\u0E23\u0E30\u0E40\u0E20\u0E17\u0E41\u0E1A\u0E19\u0E14\u0E4C"],
  "Pendiente del corte": ["Cut slope", "Inclina\xE7\xE3o do corte", "Pente de coupure", "Ebakiaren malda", "\u041A\u0440\u0443\u0442\u0438\u0437\u043D\u0430 \u0441\u0440\u0435\u0437\u0430", "\u30AB\u30C3\u30C8\u306E\u30B9\u30ED\u30FC\u30D7", "\uCEF7 \uAE30\uC6B8\uAE30", "\u5207\u9664\u659C\u7387", "\u0E04\u0E27\u0E32\u0E21\u0E0A\u0E31\u0E19\u0E02\u0E2D\u0E07\u0E01\u0E32\u0E23\u0E15\u0E31\u0E14"],
  Banda: ["Band", "Banda", "Bande", "Banda", "\u041F\u043E\u043B\u043E\u0441\u0430", "\u30D0\u30F3\u30C9", "\uBC34\uB4DC", "\u9891\u6BB5", "\u0E41\u0E1A\u0E19\u0E14\u0E4C"],
  tipo: ["type", "tipo", "type", "mota", "\u0442\u0438\u043F", "\u7A2E\u985E", "\uC720\uD615", "\u7C7B\u578B", "\u0E1B\u0E23\u0E30\u0E40\u0E20\u0E17"],
  frecuencia: ["frequency", "frequ\xEAncia", "fr\xE9quence", "maiztasuna", "\u0447\u0430\u0441\u0442\u043E\u0442\u0430", "\u5468\u6CE2\u6570", "\uC8FC\uD30C\uC218", "\u9891\u7387", "\u0E04\u0E27\u0E32\u0E21\u0E16\u0E35\u0E48"],
  ganancia: ["gain", "ganho", "gain", "irabazia", "\u0443\u0441\u0438\u043B\u0435\u043D\u0438\u0435", "\u30B2\u30A4\u30F3", "\uAC8C\uC778", "\u589E\u76CA", "\u0E40\u0E01\u0E19"],
  "pendiente del corte": ["cut slope", "inclina\xE7\xE3o do corte", "pente de coupure", "ebakiaren malda", "\u043A\u0440\u0443\u0442\u0438\u0437\u043D\u0430 \u0441\u0440\u0435\u0437\u0430", "\u30AB\u30C3\u30C8\u306E\u30B9\u30ED\u30FC\u30D7", "\uCEF7 \uAE30\uC6B8\uAE30", "\u5207\u9664\u659C\u7387", "\u0E04\u0E27\u0E32\u0E21\u0E0A\u0E31\u0E19\u0E02\u0E2D\u0E07\u0E01\u0E32\u0E23\u0E15\u0E31\u0E14"],
  // --- las opciones
  "Pasa bajos": ["Low pass", "Passa-baixas", "Passe-bas", "Behe-pasakoa", "\u041D\u0438\u0436\u043D\u0438\u0445 \u0447\u0430\u0441\u0442\u043E\u0442", "\u30ED\u30FC\u30D1\u30B9", "\uB85C\uC6B0\uD328\uC2A4", "\u4F4E\u901A", "\u0E42\u0E25\u0E27\u0E4C\u0E1E\u0E32\u0E2A"],
  "Pasa altos": ["High pass", "Passa-altas", "Passe-haut", "Goi-pasakoa", "\u0412\u0435\u0440\u0445\u043D\u0438\u0445 \u0447\u0430\u0441\u0442\u043E\u0442", "\u30CF\u30A4\u30D1\u30B9", "\uD558\uC774\uD328\uC2A4", "\u9AD8\u901A", "\u0E44\u0E2E\u0E1E\u0E32\u0E2A"],
  "Pasa banda": ["Band pass", "Passa-banda", "Passe-bande", "Banda-pasakoa", "\u041F\u043E\u043B\u043E\u0441\u043E\u0432\u043E\u0439", "\u30D0\u30F3\u30C9\u30D1\u30B9", "\uBC34\uB4DC\uD328\uC2A4", "\u5E26\u901A", "\u0E41\u0E1A\u0E19\u0E14\u0E4C\u0E1E\u0E32\u0E2A"],
  Muesca: ["Notch", "Rejeita-banda", "Coupe-bande", "Koska", "\u0420\u0435\u0436\u0435\u043A\u0442\u043E\u0440\u043D\u044B\u0439", "\u30CE\u30C3\u30C1", "\uB178\uCE58", "\u9677\u6CE2", "\u0E19\u0E47\u0E2D\u0E15\u0E0A\u0E4C"],
  Campana: ["Bell", "Sino", "Cloche", "Kanpaia", "\u041A\u043E\u043B\u043E\u043A\u043E\u043B", "\u30D9\u30EB", "\uBCA8", "\u949F\u5F62", "\u0E23\u0E30\u0E06\u0E31\u0E07"],
  "Repisa baja": ["Low shelf", "Prateleira baixa", "Plateau grave", "Apal baxua", "\u041F\u043E\u043B\u043A\u0430 \u041D\u0427", "\u30ED\u30FC\u30B7\u30A7\u30EB\u30D5", "\uB85C\uC6B0 \uC178\uD504", "\u4F4E\u67B6", "\u0E42\u0E25\u0E27\u0E4C\u0E40\u0E0A\u0E25\u0E1F\u0E4C"],
  "Repisa alta": ["High shelf", "Prateleira alta", "Plateau aigu", "Apal altua", "\u041F\u043E\u043B\u043A\u0430 \u0412\u0427", "\u30CF\u30A4\u30B7\u30A7\u30EB\u30D5", "\uD558\uC774 \uC178\uD504", "\u9AD8\u67B6", "\u0E44\u0E2E\u0E40\u0E0A\u0E25\u0E1F\u0E4C"],
  "Corte bajo": ["Low cut", "Corte baixo", "Coupe-bas", "Behe-ebakia", "\u0421\u0440\u0435\u0437 \u041D\u0427", "\u30ED\u30FC\u30AB\u30C3\u30C8", "\uB85C\uC6B0 \uCEF7", "\u4F4E\u5207", "\u0E42\u0E25\u0E27\u0E4C\u0E04\u0E31\u0E15"],
  "Corte alto": ["High cut", "Corte alto", "Coupe-haut", "Goi-ebakia", "\u0421\u0440\u0435\u0437 \u0412\u0427", "\u30CF\u30A4\u30AB\u30C3\u30C8", "\uD558\uC774 \uCEF7", "\u9AD8\u5207", "\u0E44\u0E2E\u0E04\u0E31\u0E15"],
  Seno: ["Sine", "Senoide", "Sinus", "Sinua", "\u0421\u0438\u043D\u0443\u0441", "\u30B5\u30A4\u30F3", "\uC0AC\uC778", "\u6B63\u5F26", "\u0E44\u0E0B\u0E19\u0E4C"],
  Tri\u00E1ngulo: ["Triangle", "Tri\xE2ngulo", "Triangle", "Triangelua", "\u0422\u0440\u0435\u0443\u0433\u043E\u043B\u044C\u043D\u0438\u043A", "\u4E09\u89D2", "\uC0BC\uAC01", "\u4E09\u89D2", "\u0E2A\u0E32\u0E21\u0E40\u0E2B\u0E25\u0E35\u0E48\u0E22\u0E21"],
  Cuadrada: ["Square", "Quadrada", "Carr\xE9", "Karratua", "\u041F\u0440\u044F\u043C\u043E\u0443\u0433\u043E\u043B\u044C\u043D\u0430\u044F", "\u77E9\u5F62", "\uC0AC\uAC01", "\u65B9\u6CE2", "\u0E2A\u0E35\u0E48\u0E40\u0E2B\u0E25\u0E35\u0E48\u0E22\u0E21"],
  // --- el sampler
  Sampler: ["Sampler", "Sampler", "\xC9chantillonneur", "Sampler-a", "\u0421\u044D\u043C\u043F\u043B\u0435\u0440", "\u30B5\u30F3\u30D7\u30E9\u30FC", "\uC0D8\uD50C\uB7EC", "\u91C7\u6837\u5668", "\u0E41\u0E0B\u0E21\u0E40\u0E1E\u0E25\u0E2D\u0E23\u0E4C"],
  Volumen: ["Volume", "Volume", "Volume", "Bolumena", "\u0413\u0440\u043E\u043C\u043A\u043E\u0441\u0442\u044C", "\u97F3\u91CF", "\uBCFC\uB968", "\u97F3\u91CF", "\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  Paneo: ["Pan", "Pan", "Panoramique", "Panoramikoa", "\u041F\u0430\u043D\u043E\u0440\u0430\u043C\u0430", "\u30D1\u30F3", "\uD32C", "\u58F0\u50CF", "\u0E41\u0E1E\u0E19"],
  Afinaci\u00F3n: ["Tuning", "Afina\xE7\xE3o", "Accord", "Afinazioa", "\u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0430", "\u30C1\u30E5\u30FC\u30CB\u30F3\u30B0", "\uD29C\uB2DD", "\u8C03\u97F3", "\u0E01\u0E32\u0E23\u0E08\u0E39\u0E19"],
  Decaimiento: ["Decay", "Decaimento", "D\xE9clin", "Gainbehera", "\u0421\u043F\u0430\u0434", "\u30C7\u30A3\u30B1\u30A4", "\uB514\uCF00\uC774", "\u8870\u51CF", "\u0E14\u0E35\u0E40\u0E04\u0E22\u0E4C"],
  Sostenido: ["Sustain", "Sustenta\xE7\xE3o", "Maintien", "Iraupena", "\u041F\u043E\u0434\u0434\u0435\u0440\u0436\u043A\u0430", "\u30B5\u30B9\u30C6\u30A4\u30F3", "\uC11C\uC2A4\uD14C\uC778", "\u5EF6\u97F3", "\u0E0B\u0E31\u0E2A\u0E40\u0E17\u0E19"],
  Soltado: ["Release", "Libera\xE7\xE3o", "Rel\xE2chement", "Askatzea", "\u0417\u0430\u0442\u0443\u0445\u0430\u043D\u0438\u0435", "\u30EA\u30EA\u30FC\u30B9", "\uB9B4\uB9AC\uC2A4", "\u91CA\u653E", "\u0E23\u0E35\u0E25\u0E35\u0E2A"],
  Sensibilidad: ["Velocity", "Sensibilidade", "Sensibilit\xE9", "Sentikortasuna", "\u0427\u0443\u0432\u0441\u0442\u0432\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0441\u0442\u044C", "\u30D9\u30ED\u30B7\u30C6\u30A3\u611F\u5EA6", "\uBCA8\uB85C\uC2DC\uD2F0 \uAC10\uB3C4", "\u529B\u5EA6\u7075\u654F\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E44\u0E27\u0E15\u0E48\u0E2D\u0E41\u0E23\u0E07\u0E01\u0E14"],
  Desde: ["From", "De", "De", "Hemendik", "\u041E\u0442", "\u4E0B\u9650", "\uC2DC\uC791", "\u4ECE", "\u0E08\u0E32\u0E01"],
  Hasta: ["To", "At\xE9", "\xC0", "Hona", "\u0414\u043E", "\u4E0A\u9650", "\uB05D", "\u5230", "\u0E16\u0E36\u0E07"],
  Ra\u00EDz: ["Root", "Raiz", "Fondamentale", "Erroa", "\u041A\u043E\u0440\u0435\u043D\u044C", "\u30EB\u30FC\u30C8", "\uB8E8\uD2B8", "\u6839\u97F3", "\u0E42\u0E19\u0E49\u0E15\u0E23\u0E32\u0E01"],
  "Golpe (bater\xEDa)": ["One-shot (drums)", "Disparo (bateria)", "Coup (batterie)", "Kolpea (bateria)", "\u0423\u0434\u0430\u0440 (\u0443\u0434\u0430\u0440\u043D\u044B\u0435)", "\u30EF\u30F3\u30B7\u30E7\u30C3\u30C8\uFF08\u30C9\u30E9\u30E0\uFF09", "\uC6D0\uC0F7 (\uB4DC\uB7FC)", "\u5355\u6B21\u89E6\u53D1\uFF08\u9F13\uFF09", "\u0E27\u0E31\u0E19\u0E0A\u0E47\u0E2D\u0E15 (\u0E01\u0E25\u0E2D\u0E07)"],
  Piano: ["Piano", "Piano", "Piano", "Pianoa", "\u0424\u043E\u0440\u0442\u0435\u043F\u0438\u0430\u043D\u043E", "\u30D4\u30A2\u30CE", "\uD53C\uC544\uB178", "\u94A2\u7434", "\u0E40\u0E1B\u0E35\u0E22\u0E42\u0E19"],
  Bater\u00EDa: ["Drums", "Bateria", "Batterie", "Bateria", "\u0423\u0434\u0430\u0440\u043D\u044B\u0435", "\u30C9\u30E9\u30E0", "\uB4DC\uB7FC", "\u9F13", "\u0E01\u0E25\u0E2D\u0E07"],
  "Nueva zona de piano": ["New piano zone", "Nova zona de piano", "Nouvelle zone de piano", "Piano-eremu berria", "\u041D\u043E\u0432\u0430\u044F \u0437\u043E\u043D\u0430 \u0444\u043E\u0440\u0442\u0435\u043F\u0438\u0430\u043D\u043E", "\u65B0\u3057\u3044\u30D4\u30A2\u30CE\u30BE\u30FC\u30F3", "\uC0C8 \uD53C\uC544\uB178 \uC874", "\u65B0\u5EFA\u94A2\u7434\u533A\u57DF", "\u0E42\u0E0B\u0E19\u0E40\u0E1B\u0E35\u0E22\u0E42\u0E19\u0E43\u0E2B\u0E21\u0E48"],
  "Nueva zona de bater\xEDa": ["New drum zone", "Nova zona de bateria", "Nouvelle zone de batterie", "Bateria-eremu berria", "\u041D\u043E\u0432\u0430\u044F \u0437\u043E\u043D\u0430 \u0443\u0434\u0430\u0440\u043D\u044B\u0445", "\u65B0\u3057\u3044\u30C9\u30E9\u30E0\u30BE\u30FC\u30F3", "\uC0C8 \uB4DC\uB7FC \uC874", "\u65B0\u5EFA\u9F13\u533A\u57DF", "\u0E42\u0E0B\u0E19\u0E01\u0E25\u0E2D\u0E07\u0E43\u0E2B\u0E21\u0E48"],
  General: ["General", "Geral", "G\xE9n\xE9ral", "Orokorra", "\u041E\u0431\u0449\u0435\u0435", "\u5168\u822C", "\uC77C\uBC18", "\u5E38\u89C4", "\u0E17\u0E31\u0E48\u0E27\u0E44\u0E1B"],
  Color: ["Color", "Cor", "Couleur", "Kolorea", "\u041E\u043A\u0440\u0430\u0441\u043A\u0430", "\u30AB\u30E9\u30FC", "\uCEEC\uB7EC", "\u97F3\u8272", "\u0E2A\u0E35\u0E2A\u0E31\u0E19"],
  "Vaiv\xE9n 1": ["LFO 1", "LFO 1", "LFO 1", "LFO 1", "LFO 1", "LFO 1", "LFO 1", "LFO 1", "LFO 1"],
  "Vaiv\xE9n 2": ["LFO 2", "LFO 2", "LFO 2", "LFO 2", "LFO 2", "LFO 2", "LFO 2", "LFO 2", "LFO 2"],
  Corte: ["Cutoff", "Corte", "Coupure", "Ebaketa", "\u0421\u0440\u0435\u0437", "\u30AB\u30C3\u30C8\u30AA\u30D5", "\uCEF7\uC624\uD504", "\u622A\u6B62", "\u0E04\u0E31\u0E15\u0E2D\u0E2D\u0E1F"],
  Envolvente: ["Envelope", "Envelope", "Enveloppe", "Inguratzailea", "\u041E\u0433\u0438\u0431\u0430\u044E\u0449\u0430\u044F", "\u30A8\u30F3\u30D9\u30ED\u30FC\u30D7", "\uC5D4\uBC8C\uB85C\uD504", "\u5305\u7EDC", "\u0E40\u0E2D\u0E19\u0E40\u0E27\u0E42\u0E25\u0E1B"],
  "Envolvente del filtro": ["Filter envelope", "Envelope do filtro", "Enveloppe du filtre", "Iragazkiaren inguratzailea", "\u041E\u0433\u0438\u0431\u0430\u044E\u0449\u0430\u044F \u0444\u0438\u043B\u044C\u0442\u0440\u0430", "\u30D5\u30A3\u30EB\u30BF\u30FC\u30A8\u30F3\u30D9\u30ED\u30FC\u30D7", "\uD544\uD130 \uC5D4\uBC8C\uB85C\uD504", "\u6EE4\u6CE2\u5668\u5305\u7EDC", "\u0E40\u0E2D\u0E19\u0E40\u0E27\u0E42\u0E25\u0E1B\u0E02\u0E2D\u0E07\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C"],
  "Ataque del filtro": ["Filter attack", "Ataque do filtro", "Attaque du filtre", "Iragazkiaren erasoa", "\u0410\u0442\u0430\u043A\u0430 \u0444\u0438\u043B\u044C\u0442\u0440\u0430", "\u30D5\u30A3\u30EB\u30BF\u30FC\u306E\u30A2\u30BF\u30C3\u30AF", "\uD544\uD130 \uC5B4\uD0DD", "\u6EE4\u6CE2\u5668\u8D77\u97F3", "\u0E41\u0E2D\u0E17\u0E41\u0E17\u0E04\u0E02\u0E2D\u0E07\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C"],
  Ca\u00EDda: ["Decay", "Queda", "Chute", "Jaitsiera", "\u0421\u043F\u0430\u0434", "\u30C7\u30A3\u30B1\u30A4", "\uB514\uCF00\uC774", "\u8870\u51CF", "\u0E14\u0E35\u0E40\u0E04\u0E22\u0E4C"],
  "Ca\xEDda del filtro": ["Filter decay", "Queda do filtro", "Chute du filtre", "Iragazkiaren jaitsiera", "\u0421\u043F\u0430\u0434 \u0444\u0438\u043B\u044C\u0442\u0440\u0430", "\u30D5\u30A3\u30EB\u30BF\u30FC\u306E\u30C7\u30A3\u30B1\u30A4", "\uD544\uD130 \uB514\uCF00\uC774", "\u6EE4\u6CE2\u5668\u8870\u51CF", "\u0E14\u0E35\u0E40\u0E04\u0E22\u0E4C\u0E02\u0E2D\u0E07\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C"],
  Distorsi\u00F3n: ["Distortion", "Distor\xE7\xE3o", "Distorsion", "Distortsioa", "\u0418\u0441\u043A\u0430\u0436\u0435\u043D\u0438\u0435", "\u30C7\u30A3\u30B9\u30C8\u30FC\u30B7\u30E7\u30F3", "\uB514\uC2A4\uD1A0\uC158", "\u5931\u771F", "\u0E14\u0E34\u0E2A\u0E17\u0E2D\u0E23\u0E4C\u0E0A\u0E31\u0E19"],
  "Mezcla de la distorsi\xF3n": ["Distortion mix", "Mistura da distor\xE7\xE3o", "M\xE9lange de la distorsion", "Distortsioaren nahasketa", "\u041C\u0438\u043A\u0441 \u0438\u0441\u043A\u0430\u0436\u0435\u043D\u0438\u044F", "\u30C7\u30A3\u30B9\u30C8\u30FC\u30B7\u30E7\u30F3\u306E\u30DF\u30C3\u30AF\u30B9", "\uB514\uC2A4\uD1A0\uC158 \uBBF9\uC2A4", "\u5931\u771F\u6DF7\u5408", "\u0E21\u0E34\u0E01\u0E0B\u0E4C\u0E02\u0E2D\u0E07\u0E14\u0E34\u0E2A\u0E17\u0E2D\u0E23\u0E4C\u0E0A\u0E31\u0E19"],
  Ruido: ["Noise", "Ru\xEDdo", "Bruit", "Zarata", "\u0428\u0443\u043C", "\u30CE\u30A4\u30BA", "\uB178\uC774\uC988", "\u566A\u58F0", "\u0E19\u0E2D\u0E22\u0E2A\u0E4C"],
  Desafinado: ["Detune", "Desafina\xE7\xE3o", "D\xE9saccord", "Desafinazioa", "\u0420\u0430\u0441\u0441\u0442\u0440\u043E\u0439\u043A\u0430", "\u30C7\u30C1\u30E5\u30FC\u30F3", "\uB514\uD2A0", "\u5931\u8C10", "\u0E14\u0E35\u0E08\u0E39\u0E19"],
  Sub: ["Sub", "Sub", "Sub", "Sub", "\u0421\u0430\u0431", "\u30B5\u30D6", "\uC11C\uBE0C", "\u526F\u632F\u8361\u5668", "\u0E0B\u0E31\u0E1A"],
  Octava: ["Octave", "Oitava", "Octave", "Zortzidun", "\u041E\u043A\u0442\u0430\u0432\u0430", "\u30AA\u30AF\u30BF\u30FC\u30D6", "\uC625\uD0C0\uBE0C", "\u516B\u5EA6", "\u0E2D\u0E47\u0E2D\u0E01\u0E40\u0E17\u0E1F"],
  "Octava del sub": ["Sub octave", "Oitava do sub", "Octave du sub", "Subaren zortziduna", "\u041E\u043A\u0442\u0430\u0432\u0430 \u0441\u0430\u0431\u0430", "\u30B5\u30D6\u306E\u30AA\u30AF\u30BF\u30FC\u30D6", "\uC11C\uBE0C \uC625\uD0C0\uBE0C", "\u526F\u632F\u8361\u5668\u516B\u5EA6", "\u0E2D\u0E47\u0E2D\u0E01\u0E40\u0E17\u0E1F\u0E02\u0E2D\u0E07\u0E0B\u0E31\u0E1A"],
  "Forma del sub": ["Sub shape", "Forma do sub", "Forme du sub", "Subaren forma", "\u0424\u043E\u0440\u043C\u0430 \u0441\u0430\u0431\u0430", "\u30B5\u30D6\u306E\u6CE2\u5F62", "\uC11C\uBE0C \uD30C\uD615", "\u526F\u632F\u8361\u5668\u6CE2\u5F62", "\u0E23\u0E39\u0E1B\u0E04\u0E25\u0E37\u0E48\u0E19\u0E02\u0E2D\u0E07\u0E0B\u0E31\u0E1A"],
  Apagado: ["Off", "Desligado", "\xC9teint", "Itzalita", "\u0412\u044B\u043A\u043B.", "\u30AA\u30D5", "\uB054", "\u5173\u95ED", "\u0E1B\u0E34\u0E14"],
  Sierra: ["Saw", "Serra", "Scie", "Zerra", "\u041F\u0438\u043B\u0430", "\u30CE\u30B3\u30AE\u30EA", "\uD1B1\uB2C8", "\u952F\u9F7F", "\u0E1F\u0E31\u0E19\u0E40\u0E25\u0E37\u0E48\u0E2D\u0E22"],
  Azar: ["Random", "Aleat\xF3rio", "Al\xE9atoire", "Ausazkoa", "\u0421\u043B\u0443\u0447\u0430\u0439\u043D\u043E", "\u30E9\u30F3\u30C0\u30E0", "\uB79C\uB364", "\u968F\u673A", "\u0E2A\u0E38\u0E48\u0E21"],
  Altura: ["Pitch", "Altura", "Hauteur", "Altuera", "\u0412\u044B\u0441\u043E\u0442\u0430", "\u30D4\u30C3\u30C1", "\uD53C\uCE58", "\u97F3\u9AD8", "\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  Destino: ["Target", "Destino", "Cible", "Helburua", "\u0426\u0435\u043B\u044C", "\u9001\u308A\u5148", "\uB300\uC0C1", "\u76EE\u6807", "\u0E1B\u0E25\u0E32\u0E22\u0E17\u0E32\u0E07"],
  "Forma del vaiv\xE9n 1": ["LFO 1 shape", "Forma do LFO 1", "Forme du LFO 1", "LFO 1aren forma", "\u0424\u043E\u0440\u043C\u0430 LFO 1", "LFO 1\u306E\u6CE2\u5F62", "LFO 1 \uD30C\uD615", "LFO 1 \u6CE2\u5F62", "\u0E23\u0E39\u0E1B\u0E04\u0E25\u0E37\u0E48\u0E19\u0E02\u0E2D\u0E07 LFO 1"],
  "Forma del vaiv\xE9n 2": ["LFO 2 shape", "Forma do LFO 2", "Forme du LFO 2", "LFO 2aren forma", "\u0424\u043E\u0440\u043C\u0430 LFO 2", "LFO 2\u306E\u6CE2\u5F62", "LFO 2 \uD30C\uD615", "LFO 2 \u6CE2\u5F62", "\u0E23\u0E39\u0E1B\u0E04\u0E25\u0E37\u0E48\u0E19\u0E02\u0E2D\u0E07 LFO 2"],
  "Velocidad del vaiv\xE9n 1": ["LFO 1 rate", "Velocidade do LFO 1", "Vitesse du LFO 1", "LFO 1aren abiadura", "\u0421\u043A\u043E\u0440\u043E\u0441\u0442\u044C LFO 1", "LFO 1\u306E\u901F\u3055", "LFO 1 \uC18D\uB3C4", "LFO 1 \u901F\u7387", "\u0E04\u0E27\u0E32\u0E21\u0E40\u0E23\u0E47\u0E27\u0E02\u0E2D\u0E07 LFO 1"],
  "Velocidad del vaiv\xE9n 2": ["LFO 2 rate", "Velocidade do LFO 2", "Vitesse du LFO 2", "LFO 2aren abiadura", "\u0421\u043A\u043E\u0440\u043E\u0441\u0442\u044C LFO 2", "LFO 2\u306E\u901F\u3055", "LFO 2 \uC18D\uB3C4", "LFO 2 \u901F\u7387", "\u0E04\u0E27\u0E32\u0E21\u0E40\u0E23\u0E47\u0E27\u0E02\u0E2D\u0E07 LFO 2"],
  "Profundidad del vaiv\xE9n 1": ["LFO 1 depth", "Profundidade do LFO 1", "Profondeur du LFO 1", "LFO 1aren sakonera", "\u0413\u043B\u0443\u0431\u0438\u043D\u0430 LFO 1", "LFO 1\u306E\u6DF1\u3055", "LFO 1 \uAE4A\uC774", "LFO 1 \u6DF1\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E25\u0E36\u0E01\u0E02\u0E2D\u0E07 LFO 1"],
  "Profundidad del vaiv\xE9n 2": ["LFO 2 depth", "Profundidade do LFO 2", "Profondeur du LFO 2", "LFO 2aren sakonera", "\u0413\u043B\u0443\u0431\u0438\u043D\u0430 LFO 2", "LFO 2\u306E\u6DF1\u3055", "LFO 2 \uAE4A\uC774", "LFO 2 \u6DF1\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E25\u0E36\u0E01\u0E02\u0E2D\u0E07 LFO 2"],
  "Destino del vaiv\xE9n 1": ["LFO 1 target", "Destino do LFO 1", "Cible du LFO 1", "LFO 1aren helburua", "\u0426\u0435\u043B\u044C LFO 1", "LFO 1\u306E\u9001\u308A\u5148", "LFO 1 \uB300\uC0C1", "LFO 1 \u76EE\u6807", "\u0E1B\u0E25\u0E32\u0E22\u0E17\u0E32\u0E07\u0E02\u0E2D\u0E07 LFO 1"],
  "Destino del vaiv\xE9n 2": ["LFO 2 target", "Destino do LFO 2", "Cible du LFO 2", "LFO 2aren helburua", "\u0426\u0435\u043B\u044C LFO 2", "LFO 2\u306E\u9001\u308A\u5148", "LFO 2 \uB300\uC0C1", "LFO 2 \u76EE\u6807", "\u0E1B\u0E25\u0E32\u0E22\u0E17\u0E32\u0E07\u0E02\u0E2D\u0E07 LFO 2"],
  "Estirar al tempo": ["Stretch to tempo", "Esticar ao tempo", "\xC9tirer au tempo", "Tempora luzatu", "\u0420\u0430\u0441\u0442\u044F\u043D\u0443\u0442\u044C \u043F\u043E\u0434 \u0442\u0435\u043C\u043F", "\u30C6\u30F3\u30DD\u306B\u5408\u308F\u305B\u3066\u4F38\u7E2E", "\uD15C\uD3EC\uC5D0 \uB9DE\uCDB0 \uB298\uC774\uAE30", "\u6309\u901F\u5EA6\u4F38\u7F29", "\u0E22\u0E37\u0E14\u0E15\u0E32\u0E21\u0E08\u0E31\u0E07\u0E2B\u0E27\u0E30"],
  "Sin estirar": ["No stretch", "Sem esticar", "Sans \xE9tirer", "Luzatu gabe", "\u0411\u0435\u0437 \u0440\u0430\u0441\u0442\u044F\u0436\u0435\u043D\u0438\u044F", "\u4F38\u7E2E\u306A\u3057", "\uB298\uC774\uC9C0 \uC54A\uC74C", "\u4E0D\u4F38\u7F29", "\u0E44\u0E21\u0E48\u0E22\u0E37\u0E14"],
  Tiempos: ["Beats", "Tempos", "Temps", "Taupadak", "\u0414\u043E\u043B\u0438", "\u62CD", "\uBC15", "\u62CD", "\u0E08\u0E31\u0E07\u0E2B\u0E27\u0E30"],
  Fuente: ["Source", "Fonte", "Source", "Iturria", "\u0418\u0441\u0442\u043E\u0447\u043D\u0438\u043A", "\u30BD\u30FC\u30B9", "\uC18C\uC2A4", "\u6765\u6E90", "\u0E41\u0E2B\u0E25\u0E48\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  Audio: ["Audio", "\xC1udio", "Audio", "Audioa", "\u0410\u0443\u0434\u0438\u043E", "\u30AA\u30FC\u30C7\u30A3\u30AA", "\uC624\uB514\uC624", "\u97F3\u9891", "\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  Oscilador: ["Oscillator", "Oscilador", "Oscillateur", "Osziladorea", "\u041E\u0441\u0446\u0438\u043B\u043B\u044F\u0442\u043E\u0440", "\u30AA\u30B7\u30EC\u30FC\u30BF\u30FC", "\uC624\uC2E4\uB808\uC774\uD130", "\u632F\u8361\u5668", "\u0E2D\u0E2D\u0E2A\u0E0B\u0E34\u0E25\u0E40\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C"],
  Milisegundos: ["Milliseconds", "Milissegundos", "Millisecondes", "Milisegundoak", "\u041C\u0438\u043B\u043B\u0438\u0441\u0435\u043A\u0443\u043D\u0434\u044B", "\u30DF\u30EA\u79D2", "\uBC00\uB9AC\uCD08", "\u6BEB\u79D2", "\u0E21\u0E34\u0E25\u0E25\u0E34\u0E27\u0E34\u0E19\u0E32\u0E17\u0E35"],
  "Desde Pizarrita": ["From Pizarrita", "Do Pizarrita", "Depuis Pizarrita", "Pizarritatik", "\u0418\u0437 Pizarrita", "Pizarrita\u304B\u3089", "Pizarrita\uC5D0\uC11C", "\u4ECE Pizarrita", "\u0E08\u0E32\u0E01 Pizarrita"],
  Moldear: ["Shape", "Moldar", "Fa\xE7onner", "Moldatu", "\u0424\u043E\u0440\u043C\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435", "\u97F3\u4F5C\u308A", "\uC74C\uC0C9 \uB2E4\uB4EC\uAE30", "\u5851\u9020", "\u0E1B\u0E23\u0E31\u0E1A\u0E41\u0E15\u0E48\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  "Intensidad de la nota": ["Velocity", "Intensidade da nota", "V\xE9locit\xE9", "Notaren indarra", "\u0421\u0438\u043B\u0430 \u043D\u0430\u0436\u0430\u0442\u0438\u044F", "\u30D9\u30ED\u30B7\u30C6\u30A3", "\uBCA8\uB85C\uC2DC\uD2F0", "\u529B\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E41\u0E23\u0E07\u0E02\u0E2D\u0E07\u0E42\u0E19\u0E49\u0E15"],
  Tecla: ["Key", "Tecla", "Touche", "Tekla", "\u041A\u043B\u0430\u0432\u0438\u0448\u0430", "\u30AD\u30FC", "\uAC74\uBC18", "\u7434\u952E", "\u0E04\u0E35\u0E22\u0E4C"],
  Tiempo: ["Time", "Tempo", "Temps", "Denbora", "\u0412\u0440\u0435\u043C\u044F", "\u30BF\u30A4\u30E0", "\uD0C0\uC784", "\u65F6\u95F4", "\u0E40\u0E27\u0E25\u0E32"],
  Nivel: ["Level", "N\xEDvel", "Niveau", "Maila", "\u0423\u0440\u043E\u0432\u0435\u043D\u044C", "\u30EC\u30D9\u30EB", "\uB808\uBCA8", "\u7535\u5E73", "\u0E23\u0E30\u0E14\u0E31\u0E1A"],
  "Retardo de entrada": ["Start delay", "Atraso de entrada", "Retard de d\xE9part", "Hasierako atzerapena", "\u0417\u0430\u0434\u0435\u0440\u0436\u043A\u0430 \u043D\u0430\u0447\u0430\u043B\u0430", "\u30B9\u30BF\u30FC\u30C8\u30FB\u30C7\u30A3\u30EC\u30A4", "\uC2DC\uC791 \uC9C0\uC5F0", "\u8D77\u59CB\u5EF6\u8FDF", "\u0E2B\u0E19\u0E48\u0E27\u0E07\u0E40\u0E27\u0E25\u0E32\u0E40\u0E23\u0E34\u0E48\u0E21\u0E15\u0E49\u0E19"],
  "Nivel de ataque": ["Attack level", "N\xEDvel de ataque", "Niveau d\u2019attaque", "Eraso-maila", "\u0423\u0440\u043E\u0432\u0435\u043D\u044C \u0430\u0442\u0430\u043A\u0438", "\u30A2\u30BF\u30C3\u30AF\u30FB\u30EC\u30D9\u30EB", "\uC5B4\uD0DD \uB808\uBCA8", "\u8D77\u97F3\u7535\u5E73", "\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E41\u0E2D\u0E17\u0E41\u0E17\u0E04"],
  Quiebre: ["Break point", "Ponto de quebra", "Point de rupture", "Haustura-puntua", "\u0422\u043E\u0447\u043A\u0430 \u043F\u0435\u0440\u0435\u0433\u0438\u0431\u0430", "\u30D6\u30EC\u30A4\u30AF\u30FB\u30DD\u30A4\u30F3\u30C8", "\uBE0C\uB808\uC774\uD06C \uD3EC\uC778\uD2B8", "\u65AD\u70B9", "\u0E08\u0E38\u0E14\u0E2B\u0E31\u0E01\u0E40\u0E2B"],
  Intensidad: ["Intensity", "Intensidade", "Intensit\xE9", "Intentsitatea", "\u0418\u043D\u0442\u0435\u043D\u0441\u0438\u0432\u043D\u043E\u0441\u0442\u044C", "\u30A4\u30F3\u30C6\u30F3\u30B7\u30C6\u30A3", "\uAC15\uB3C4", "\u5F3A\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E40\u0E02\u0E49\u0E21"],
  "Nivel inicial": ["Start level", "N\xEDvel inicial", "Niveau initial", "Hasierako maila", "\u041D\u0430\u0447\u0430\u043B\u044C\u043D\u044B\u0439 \u0443\u0440\u043E\u0432\u0435\u043D\u044C", "\u30B9\u30BF\u30FC\u30C8\u30FB\u30EC\u30D9\u30EB", "\uC2DC\uC791 \uB808\uBCA8", "\u8D77\u59CB\u7535\u5E73", "\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E23\u0E34\u0E48\u0E21\u0E15\u0E49\u0E19"],
  "Nivel final": ["Release level", "N\xEDvel final", "Niveau final", "Amaierako maila", "\u041A\u043E\u043D\u0435\u0447\u043D\u044B\u0439 \u0443\u0440\u043E\u0432\u0435\u043D\u044C", "\u30EA\u30EA\u30FC\u30B9\u30FB\u30EC\u30D9\u30EB", "\uB9B4\uB9AC\uC2A4 \uB808\uBCA8", "\u91CA\u653E\u7535\u5E73", "\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E2A\u0E38\u0E14\u0E17\u0E49\u0E32\u0E22"],
  "Ataque del volumen": ["Amp attack", "Ataque do volume", "Attaque du volume", "Bolumenaren erasoa", "\u0410\u0442\u0430\u043A\u0430 \u0433\u0440\u043E\u043C\u043A\u043E\u0441\u0442\u0438", "\u30A2\u30F3\u30D7\u306E\u30A2\u30BF\u30C3\u30AF", "\uC570\uD504 \uC5B4\uD0DD", "\u97F3\u91CF\u8D77\u97F3", "\u0E41\u0E2D\u0E17\u0E41\u0E17\u0E04\u0E02\u0E2D\u0E07\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  "Nivel de ataque del volumen": ["Amp attack level", "N\xEDvel de ataque do volume", "Niveau d\u2019attaque du volume", "Bolumenaren eraso-maila", "\u0423\u0440\u043E\u0432\u0435\u043D\u044C \u0430\u0442\u0430\u043A\u0438 \u0433\u0440\u043E\u043C\u043A\u043E\u0441\u0442\u0438", "\u30A2\u30F3\u30D7\u306E\u30A2\u30BF\u30C3\u30AF\u30FB\u30EC\u30D9\u30EB", "\uC570\uD504 \uC5B4\uD0DD \uB808\uBCA8", "\u97F3\u91CF\u8D77\u97F3\u7535\u5E73", "\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E41\u0E2D\u0E17\u0E41\u0E17\u0E04\u0E02\u0E2D\u0E07\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  "Decaimiento del volumen": ["Amp decay", "Decaimento do volume", "D\xE9clin du volume", "Bolumenaren beherakada", "\u0421\u043F\u0430\u0434 \u0433\u0440\u043E\u043C\u043A\u043E\u0441\u0442\u0438", "\u30A2\u30F3\u30D7\u306E\u30C7\u30A3\u30B1\u30A4", "\uC570\uD504 \uB514\uCF00\uC774", "\u97F3\u91CF\u8870\u51CF", "\u0E14\u0E35\u0E40\u0E04\u0E22\u0E4C\u0E02\u0E2D\u0E07\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  "Quiebre del volumen": ["Amp break point", "Ponto de quebra do volume", "Point de rupture du volume", "Bolumenaren haustura-puntua", "\u0422\u043E\u0447\u043A\u0430 \u043F\u0435\u0440\u0435\u0433\u0438\u0431\u0430 \u0433\u0440\u043E\u043C\u043A\u043E\u0441\u0442\u0438", "\u30A2\u30F3\u30D7\u306E\u30D6\u30EC\u30A4\u30AF\u30FB\u30DD\u30A4\u30F3\u30C8", "\uC570\uD504 \uBE0C\uB808\uC774\uD06C \uD3EC\uC778\uD2B8", "\u97F3\u91CF\u65AD\u70B9", "\u0E08\u0E38\u0E14\u0E2B\u0E31\u0E01\u0E40\u0E2B\u0E02\u0E2D\u0E07\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  "Pendiente del volumen": ["Amp slope", "Inclina\xE7\xE3o do volume", "Pente du volume", "Bolumenaren malda", "\u041D\u0430\u043A\u043B\u043E\u043D \u0433\u0440\u043E\u043C\u043A\u043E\u0441\u0442\u0438", "\u30A2\u30F3\u30D7\u306E\u30B9\u30ED\u30FC\u30D7", "\uC570\uD504 \uC2AC\uB85C\uD504", "\u97F3\u91CF\u659C\u7387", "\u0E2A\u0E42\u0E25\u0E1B\u0E02\u0E2D\u0E07\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  "Sostenido del volumen": ["Amp sustain", "Sustenta\xE7\xE3o do volume", "Maintien du volume", "Bolumenaren iraupena", "\u0421\u0443\u0441\u0442\u0435\u0439\u043D \u0433\u0440\u043E\u043C\u043A\u043E\u0441\u0442\u0438", "\u30A2\u30F3\u30D7\u306E\u30B5\u30B9\u30C6\u30A4\u30F3", "\uC570\uD504 \uC11C\uC2A4\uD14C\uC778", "\u97F3\u91CF\u5EF6\u97F3", "\u0E0B\u0E31\u0E2A\u0E40\u0E17\u0E19\u0E02\u0E2D\u0E07\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  "Soltado del volumen": ["Amp release", "Libera\xE7\xE3o do volume", "Rel\xE2chement du volume", "Bolumenaren askatzea", "\u0417\u0430\u0442\u0443\u0445\u0430\u043D\u0438\u0435 \u0433\u0440\u043E\u043C\u043A\u043E\u0441\u0442\u0438", "\u30A2\u30F3\u30D7\u306E\u30EA\u30EA\u30FC\u30B9", "\uC570\uD504 \uB9B4\uB9AC\uC2A4", "\u97F3\u91CF\u91CA\u653E", "\u0E23\u0E35\u0E25\u0E35\u0E2A\u0E02\u0E2D\u0E07\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  "Sensibilidad del volumen": ["Amp velocity", "Sensibilidade do volume", "V\xE9locit\xE9 du volume", "Bolumenaren sentikortasuna", "\u0427\u0443\u0432\u0441\u0442\u0432\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0441\u0442\u044C \u0433\u0440\u043E\u043C\u043A\u043E\u0441\u0442\u0438", "\u30A2\u30F3\u30D7\u306E\u30D9\u30ED\u30B7\u30C6\u30A3", "\uC570\uD504 \uBCA8\uB85C\uC2DC\uD2F0", "\u97F3\u91CF\u529B\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E44\u0E27\u0E02\u0E2D\u0E07\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  "Tiempos del volumen por intensidad": ["Amp EG time by velocity", "Tempos do volume pela intensidade", "Temps du volume selon la v\xE9locit\xE9", "Bolumenaren denborak indarraren arabera", "\u0412\u0440\u0435\u043C\u044F \u0433\u0440\u043E\u043C\u043A\u043E\u0441\u0442\u0438 \u043E\u0442 \u0441\u0438\u043B\u044B \u043D\u0430\u0436\u0430\u0442\u0438\u044F", "\u30A2\u30F3\u30D7EG\u30BF\u30A4\u30E0(\u30D9\u30ED\u30B7\u30C6\u30A3)", "\uBCA8\uB85C\uC2DC\uD2F0\uC5D0 \uB530\uB978 \uC570\uD504 EG \uD0C0\uC784", "\u529B\u5EA6\u63A7\u5236\u97F3\u91CF\u5305\u7EDC\u65F6\u95F4", "\u0E40\u0E27\u0E25\u0E32\u0E40\u0E2D\u0E19\u0E40\u0E27\u0E42\u0E25\u0E1B\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E15\u0E32\u0E21\u0E04\u0E27\u0E32\u0E21\u0E41\u0E23\u0E07"],
  "Tiempos del volumen por tecla": ["Amp EG time by key", "Tempos do volume pela tecla", "Temps du volume selon la touche", "Bolumenaren denborak teklaren arabera", "\u0412\u0440\u0435\u043C\u044F \u0433\u0440\u043E\u043C\u043A\u043E\u0441\u0442\u0438 \u043E\u0442 \u043A\u043B\u0430\u0432\u0438\u0448\u0438", "\u30A2\u30F3\u30D7EG\u30BF\u30A4\u30E0(\u30AD\u30FC)", "\uAC74\uBC18\uC5D0 \uB530\uB978 \uC570\uD504 EG \uD0C0\uC784", "\u7434\u952E\u63A7\u5236\u97F3\u91CF\u5305\u7EDC\u65F6\u95F4", "\u0E40\u0E27\u0E25\u0E32\u0E40\u0E2D\u0E19\u0E40\u0E27\u0E42\u0E25\u0E1B\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E15\u0E32\u0E21\u0E04\u0E35\u0E22\u0E4C"],
  "Tipo de filtro": ["Filter type", "Tipo de filtro", "Type de filtre", "Iragazki mota", "\u0422\u0438\u043F \u0444\u0438\u043B\u044C\u0442\u0440\u0430", "\u30D5\u30A3\u30EB\u30BF\u30FC\u30FB\u30BF\u30A4\u30D7", "\uD544\uD130 \uD0C0\uC785", "\u6EE4\u6CE2\u5668\u7C7B\u578B", "\u0E0A\u0E19\u0E34\u0E14\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C"],
  "Intensidad del filtro": ["Filter EG intensity", "Intensidade do filtro", "Intensit\xE9 du filtre", "Iragazkiaren intentsitatea", "\u0413\u043B\u0443\u0431\u0438\u043D\u0430 \u043E\u0433\u0438\u0431\u0430\u044E\u0449\u0435\u0439 \u0444\u0438\u043B\u044C\u0442\u0440\u0430", "\u30D5\u30A3\u30EB\u30BF\u30FCEG\u30A4\u30F3\u30C6\u30F3\u30B7\u30C6\u30A3", "\uD544\uD130 EG \uAC15\uB3C4", "\u6EE4\u6CE2\u5668\u5305\u7EDC\u5F3A\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E40\u0E02\u0E49\u0E21\u0E40\u0E2D\u0E19\u0E40\u0E27\u0E42\u0E25\u0E1B\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C"],
  "Nivel inicial del filtro": ["Filter start level", "N\xEDvel inicial do filtro", "Niveau initial du filtre", "Iragazkiaren hasierako maila", "\u041D\u0430\u0447\u0430\u043B\u044C\u043D\u044B\u0439 \u0443\u0440\u043E\u0432\u0435\u043D\u044C \u0444\u0438\u043B\u044C\u0442\u0440\u0430", "\u30D5\u30A3\u30EB\u30BF\u30FC\u306E\u30B9\u30BF\u30FC\u30C8\u30FB\u30EC\u30D9\u30EB", "\uD544\uD130 \uC2DC\uC791 \uB808\uBCA8", "\u6EE4\u6CE2\u5668\u8D77\u59CB\u7535\u5E73", "\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E23\u0E34\u0E48\u0E21\u0E15\u0E49\u0E19\u0E02\u0E2D\u0E07\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C"],
  "Nivel de ataque del filtro": ["Filter attack level", "N\xEDvel de ataque do filtro", "Niveau d\u2019attaque du filtre", "Iragazkiaren eraso-maila", "\u0423\u0440\u043E\u0432\u0435\u043D\u044C \u0430\u0442\u0430\u043A\u0438 \u0444\u0438\u043B\u044C\u0442\u0440\u0430", "\u30D5\u30A3\u30EB\u30BF\u30FC\u306E\u30A2\u30BF\u30C3\u30AF\u30FB\u30EC\u30D9\u30EB", "\uD544\uD130 \uC5B4\uD0DD \uB808\uBCA8", "\u6EE4\u6CE2\u5668\u8D77\u97F3\u7535\u5E73", "\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E41\u0E2D\u0E17\u0E41\u0E17\u0E04\u0E02\u0E2D\u0E07\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C"],
  "Decaimiento del filtro": ["Filter decay", "Decaimento do filtro", "D\xE9clin du filtre", "Iragazkiaren beherakada", "\u0421\u043F\u0430\u0434 \u0444\u0438\u043B\u044C\u0442\u0440\u0430", "\u30D5\u30A3\u30EB\u30BF\u30FC\u306E\u30C7\u30A3\u30B1\u30A4", "\uD544\uD130 \uB514\uCF00\uC774", "\u6EE4\u6CE2\u5668\u8870\u51CF", "\u0E14\u0E35\u0E40\u0E04\u0E22\u0E4C\u0E02\u0E2D\u0E07\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C"],
  "Quiebre del filtro": ["Filter break point", "Ponto de quebra do filtro", "Point de rupture du filtre", "Iragazkiaren haustura-puntua", "\u0422\u043E\u0447\u043A\u0430 \u043F\u0435\u0440\u0435\u0433\u0438\u0431\u0430 \u0444\u0438\u043B\u044C\u0442\u0440\u0430", "\u30D5\u30A3\u30EB\u30BF\u30FC\u306E\u30D6\u30EC\u30A4\u30AF\u30FB\u30DD\u30A4\u30F3\u30C8", "\uD544\uD130 \uBE0C\uB808\uC774\uD06C \uD3EC\uC778\uD2B8", "\u6EE4\u6CE2\u5668\u65AD\u70B9", "\u0E08\u0E38\u0E14\u0E2B\u0E31\u0E01\u0E40\u0E2B\u0E02\u0E2D\u0E07\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C"],
  "Pendiente del filtro": ["Filter slope", "Inclina\xE7\xE3o do filtro", "Pente du filtre", "Iragazkiaren malda", "\u041D\u0430\u043A\u043B\u043E\u043D \u0444\u0438\u043B\u044C\u0442\u0440\u0430", "\u30D5\u30A3\u30EB\u30BF\u30FC\u306E\u30B9\u30ED\u30FC\u30D7", "\uD544\uD130 \uC2AC\uB85C\uD504", "\u6EE4\u6CE2\u5668\u659C\u7387", "\u0E2A\u0E42\u0E25\u0E1B\u0E02\u0E2D\u0E07\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C"],
  "Sostenido del filtro": ["Filter sustain", "Sustenta\xE7\xE3o do filtro", "Maintien du filtre", "Iragazkiaren iraupena", "\u0421\u0443\u0441\u0442\u0435\u0439\u043D \u0444\u0438\u043B\u044C\u0442\u0440\u0430", "\u30D5\u30A3\u30EB\u30BF\u30FC\u306E\u30B5\u30B9\u30C6\u30A4\u30F3", "\uD544\uD130 \uC11C\uC2A4\uD14C\uC778", "\u6EE4\u6CE2\u5668\u5EF6\u97F3", "\u0E0B\u0E31\u0E2A\u0E40\u0E17\u0E19\u0E02\u0E2D\u0E07\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C"],
  "Soltado del filtro": ["Filter release", "Libera\xE7\xE3o do filtro", "Rel\xE2chement du filtre", "Iragazkiaren askatzea", "\u0417\u0430\u0442\u0443\u0445\u0430\u043D\u0438\u0435 \u0444\u0438\u043B\u044C\u0442\u0440\u0430", "\u30D5\u30A3\u30EB\u30BF\u30FC\u306E\u30EA\u30EA\u30FC\u30B9", "\uD544\uD130 \uB9B4\uB9AC\uC2A4", "\u6EE4\u6CE2\u5668\u91CA\u653E", "\u0E23\u0E35\u0E25\u0E35\u0E2A\u0E02\u0E2D\u0E07\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C"],
  "Nivel final del filtro": ["Filter release level", "N\xEDvel final do filtro", "Niveau final du filtre", "Iragazkiaren amaierako maila", "\u041A\u043E\u043D\u0435\u0447\u043D\u044B\u0439 \u0443\u0440\u043E\u0432\u0435\u043D\u044C \u0444\u0438\u043B\u044C\u0442\u0440\u0430", "\u30D5\u30A3\u30EB\u30BF\u30FC\u306E\u30EA\u30EA\u30FC\u30B9\u30FB\u30EC\u30D9\u30EB", "\uD544\uD130 \uB9B4\uB9AC\uC2A4 \uB808\uBCA8", "\u6EE4\u6CE2\u5668\u91CA\u653E\u7535\u5E73", "\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E2A\u0E38\u0E14\u0E17\u0E49\u0E32\u0E22\u0E02\u0E2D\u0E07\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C"],
  "Intensidad del filtro por intensidad": ["Filter EG intensity by velocity", "Intensidade do filtro pela intensidade", "Intensit\xE9 du filtre selon la v\xE9locit\xE9", "Iragazkiaren intentsitatea indarraren arabera", "\u0413\u043B\u0443\u0431\u0438\u043D\u0430 \u0444\u0438\u043B\u044C\u0442\u0440\u0430 \u043E\u0442 \u0441\u0438\u043B\u044B \u043D\u0430\u0436\u0430\u0442\u0438\u044F", "\u30D5\u30A3\u30EB\u30BF\u30FCEG\u30A4\u30F3\u30C6\u30F3\u30B7\u30C6\u30A3(\u30D9\u30ED\u30B7\u30C6\u30A3)", "\uBCA8\uB85C\uC2DC\uD2F0\uC5D0 \uB530\uB978 \uD544\uD130 EG \uAC15\uB3C4", "\u529B\u5EA6\u63A7\u5236\u6EE4\u6CE2\u5668\u5305\u7EDC\u5F3A\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E40\u0E02\u0E49\u0E21\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E15\u0E32\u0E21\u0E04\u0E27\u0E32\u0E21\u0E41\u0E23\u0E07"],
  "Tiempos del filtro por intensidad": ["Filter EG time by velocity", "Tempos do filtro pela intensidade", "Temps du filtre selon la v\xE9locit\xE9", "Iragazkiaren denborak indarraren arabera", "\u0412\u0440\u0435\u043C\u044F \u0444\u0438\u043B\u044C\u0442\u0440\u0430 \u043E\u0442 \u0441\u0438\u043B\u044B \u043D\u0430\u0436\u0430\u0442\u0438\u044F", "\u30D5\u30A3\u30EB\u30BF\u30FCEG\u30BF\u30A4\u30E0(\u30D9\u30ED\u30B7\u30C6\u30A3)", "\uBCA8\uB85C\uC2DC\uD2F0\uC5D0 \uB530\uB978 \uD544\uD130 EG \uD0C0\uC784", "\u529B\u5EA6\u63A7\u5236\u6EE4\u6CE2\u5668\u5305\u7EDC\u65F6\u95F4", "\u0E40\u0E27\u0E25\u0E32\u0E40\u0E2D\u0E19\u0E40\u0E27\u0E42\u0E25\u0E1B\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E15\u0E32\u0E21\u0E04\u0E27\u0E32\u0E21\u0E41\u0E23\u0E07"],
  "Corte por tecla": ["Cutoff key tracking", "Corte pela tecla", "Coupure selon la touche", "Ebaketa teklaren arabera", "\u0421\u0440\u0435\u0437 \u043E\u0442 \u043A\u043B\u0430\u0432\u0438\u0448\u0438", "\u30AB\u30C3\u30C8\u30AA\u30D5\u30FB\u30AD\u30FC\u30C8\u30E9\u30C3\u30AF", "\uCEF7\uC624\uD504 \uD0A4 \uD2B8\uB798\uD0B9", "\u622A\u6B62\u9891\u7387\u952E\u76D8\u8DDF\u968F", "\u0E04\u0E31\u0E15\u0E2D\u0E2D\u0E1F\u0E15\u0E32\u0E21\u0E04\u0E35\u0E22\u0E4C"],
  "Tiempos del filtro por tecla": ["Filter EG time by key", "Tempos do filtro pela tecla", "Temps du filtre selon la touche", "Iragazkiaren denborak teklaren arabera", "\u0412\u0440\u0435\u043C\u044F \u0444\u0438\u043B\u044C\u0442\u0440\u0430 \u043E\u0442 \u043A\u043B\u0430\u0432\u0438\u0448\u0438", "\u30D5\u30A3\u30EB\u30BF\u30FCEG\u30BF\u30A4\u30E0(\u30AD\u30FC)", "\uAC74\uBC18\uC5D0 \uB530\uB978 \uD544\uD130 EG \uD0C0\uC784", "\u7434\u952E\u63A7\u5236\u6EE4\u6CE2\u5668\u5305\u7EDC\u65F6\u95F4", "\u0E40\u0E27\u0E25\u0E32\u0E40\u0E2D\u0E19\u0E40\u0E27\u0E42\u0E25\u0E1B\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E15\u0E32\u0E21\u0E04\u0E35\u0E22\u0E4C"],
  "Intensidad de la altura": ["Pitch EG intensity", "Intensidade da altura", "Intensit\xE9 de la hauteur", "Altueraren intentsitatea", "\u0413\u043B\u0443\u0431\u0438\u043D\u0430 \u043E\u0433\u0438\u0431\u0430\u044E\u0449\u0435\u0439 \u0432\u044B\u0441\u043E\u0442\u044B", "\u30D4\u30C3\u30C1EG\u30A4\u30F3\u30C6\u30F3\u30B7\u30C6\u30A3", "\uD53C\uCE58 EG \uAC15\uB3C4", "\u97F3\u9AD8\u5305\u7EDC\u5F3A\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E40\u0E02\u0E49\u0E21\u0E40\u0E2D\u0E19\u0E40\u0E27\u0E42\u0E25\u0E1B\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  "Nivel inicial de la altura": ["Pitch start level", "N\xEDvel inicial da altura", "Niveau initial de la hauteur", "Altueraren hasierako maila", "\u041D\u0430\u0447\u0430\u043B\u044C\u043D\u044B\u0439 \u0443\u0440\u043E\u0432\u0435\u043D\u044C \u0432\u044B\u0441\u043E\u0442\u044B", "\u30D4\u30C3\u30C1\u306E\u30B9\u30BF\u30FC\u30C8\u30FB\u30EC\u30D9\u30EB", "\uD53C\uCE58 \uC2DC\uC791 \uB808\uBCA8", "\u97F3\u9AD8\u8D77\u59CB\u7535\u5E73", "\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E23\u0E34\u0E48\u0E21\u0E15\u0E49\u0E19\u0E02\u0E2D\u0E07\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  "Ataque de la altura": ["Pitch attack", "Ataque da altura", "Attaque de la hauteur", "Altueraren erasoa", "\u0410\u0442\u0430\u043A\u0430 \u0432\u044B\u0441\u043E\u0442\u044B", "\u30D4\u30C3\u30C1\u306E\u30A2\u30BF\u30C3\u30AF", "\uD53C\uCE58 \uC5B4\uD0DD", "\u97F3\u9AD8\u8D77\u97F3", "\u0E41\u0E2D\u0E17\u0E41\u0E17\u0E04\u0E02\u0E2D\u0E07\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07 (\u0E1E\u0E34\u0E17\u0E0A\u0E4C)"],
  "Nivel de ataque de la altura": ["Pitch attack level", "N\xEDvel de ataque da altura", "Niveau d\u2019attaque de la hauteur", "Altueraren eraso-maila", "\u0423\u0440\u043E\u0432\u0435\u043D\u044C \u0430\u0442\u0430\u043A\u0438 \u0432\u044B\u0441\u043E\u0442\u044B", "\u30D4\u30C3\u30C1\u306E\u30A2\u30BF\u30C3\u30AF\u30FB\u30EC\u30D9\u30EB", "\uD53C\uCE58 \uC5B4\uD0DD \uB808\uBCA8", "\u97F3\u9AD8\u8D77\u97F3\u7535\u5E73", "\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E41\u0E2D\u0E17\u0E41\u0E17\u0E04\u0E02\u0E2D\u0E07\u0E1E\u0E34\u0E17\u0E0A\u0E4C"],
  "Decaimiento de la altura": ["Pitch decay", "Decaimento da altura", "D\xE9clin de la hauteur", "Altueraren beherakada", "\u0421\u043F\u0430\u0434 \u0432\u044B\u0441\u043E\u0442\u044B", "\u30D4\u30C3\u30C1\u306E\u30C7\u30A3\u30B1\u30A4", "\uD53C\uCE58 \uB514\uCF00\uC774", "\u97F3\u9AD8\u8870\u51CF", "\u0E14\u0E35\u0E40\u0E04\u0E22\u0E4C\u0E02\u0E2D\u0E07\u0E1E\u0E34\u0E17\u0E0A\u0E4C"],
  "Soltado de la altura": ["Pitch release", "Libera\xE7\xE3o da altura", "Rel\xE2chement de la hauteur", "Altueraren askatzea", "\u0417\u0430\u0442\u0443\u0445\u0430\u043D\u0438\u0435 \u0432\u044B\u0441\u043E\u0442\u044B", "\u30D4\u30C3\u30C1\u306E\u30EA\u30EA\u30FC\u30B9", "\uD53C\uCE58 \uB9B4\uB9AC\uC2A4", "\u97F3\u9AD8\u91CA\u653E", "\u0E23\u0E35\u0E25\u0E35\u0E2A\u0E02\u0E2D\u0E07\u0E1E\u0E34\u0E17\u0E0A\u0E4C"],
  "Nivel final de la altura": ["Pitch release level", "N\xEDvel final da altura", "Niveau final de la hauteur", "Altueraren amaierako maila", "\u041A\u043E\u043D\u0435\u0447\u043D\u044B\u0439 \u0443\u0440\u043E\u0432\u0435\u043D\u044C \u0432\u044B\u0441\u043E\u0442\u044B", "\u30D4\u30C3\u30C1\u306E\u30EA\u30EA\u30FC\u30B9\u30FB\u30EC\u30D9\u30EB", "\uD53C\uCE58 \uB9B4\uB9AC\uC2A4 \uB808\uBCA8", "\u97F3\u9AD8\u91CA\u653E\u7535\u5E73", "\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E2A\u0E38\u0E14\u0E17\u0E49\u0E32\u0E22\u0E02\u0E2D\u0E07\u0E1E\u0E34\u0E17\u0E0A\u0E4C"],
  "Intensidad de la altura por intensidad": ["Pitch EG intensity by velocity", "Intensidade da altura pela intensidade", "Intensit\xE9 de la hauteur selon la v\xE9locit\xE9", "Altueraren intentsitatea indarraren arabera", "\u0413\u043B\u0443\u0431\u0438\u043D\u0430 \u0432\u044B\u0441\u043E\u0442\u044B \u043E\u0442 \u0441\u0438\u043B\u044B \u043D\u0430\u0436\u0430\u0442\u0438\u044F", "\u30D4\u30C3\u30C1EG\u30A4\u30F3\u30C6\u30F3\u30B7\u30C6\u30A3(\u30D9\u30ED\u30B7\u30C6\u30A3)", "\uBCA8\uB85C\uC2DC\uD2F0\uC5D0 \uB530\uB978 \uD53C\uCE58 EG \uAC15\uB3C4", "\u529B\u5EA6\u63A7\u5236\u97F3\u9AD8\u5305\u7EDC\u5F3A\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E40\u0E02\u0E49\u0E21\u0E1E\u0E34\u0E17\u0E0A\u0E4C\u0E15\u0E32\u0E21\u0E04\u0E27\u0E32\u0E21\u0E41\u0E23\u0E07"],
  "Tiempos de la altura por intensidad": ["Pitch EG time by velocity", "Tempos da altura pela intensidade", "Temps de la hauteur selon la v\xE9locit\xE9", "Altueraren denborak indarraren arabera", "\u0412\u0440\u0435\u043C\u044F \u0432\u044B\u0441\u043E\u0442\u044B \u043E\u0442 \u0441\u0438\u043B\u044B \u043D\u0430\u0436\u0430\u0442\u0438\u044F", "\u30D4\u30C3\u30C1EG\u30BF\u30A4\u30E0(\u30D9\u30ED\u30B7\u30C6\u30A3)", "\uBCA8\uB85C\uC2DC\uD2F0\uC5D0 \uB530\uB978 \uD53C\uCE58 EG \uD0C0\uC784", "\u529B\u5EA6\u63A7\u5236\u97F3\u9AD8\u5305\u7EDC\u65F6\u95F4", "\u0E40\u0E27\u0E25\u0E32\u0E40\u0E2D\u0E19\u0E40\u0E27\u0E42\u0E25\u0E1B\u0E1E\u0E34\u0E17\u0E0A\u0E4C\u0E15\u0E32\u0E21\u0E04\u0E27\u0E32\u0E21\u0E41\u0E23\u0E07"],
  "Ataque general": ["Global attack", "Ataque geral", "Attaque g\xE9n\xE9rale", "Eraso orokorra", "\u041E\u0431\u0449\u0430\u044F \u0430\u0442\u0430\u043A\u0430", "\u5168\u4F53\u30A2\u30BF\u30C3\u30AF", "\uC804\uCCB4 \uC5B4\uD0DD", "\u603B\u8D77\u97F3", "\u0E41\u0E2D\u0E17\u0E41\u0E17\u0E04\u0E23\u0E27\u0E21"],
  "Decaimiento general": ["Global decay", "Decaimento geral", "D\xE9clin g\xE9n\xE9ral", "Beherakada orokorra", "\u041E\u0431\u0449\u0438\u0439 \u0441\u043F\u0430\u0434", "\u5168\u4F53\u30C7\u30A3\u30B1\u30A4", "\uC804\uCCB4 \uB514\uCF00\uC774", "\u603B\u8870\u51CF", "\u0E14\u0E35\u0E40\u0E04\u0E22\u0E4C\u0E23\u0E27\u0E21"],
  "Soltado general": ["Global release", "Libera\xE7\xE3o geral", "Rel\xE2chement g\xE9n\xE9ral", "Askatze orokorra", "\u041E\u0431\u0449\u0435\u0435 \u0437\u0430\u0442\u0443\u0445\u0430\u043D\u0438\u0435", "\u5168\u4F53\u30EA\u30EA\u30FC\u30B9", "\uC804\uCCB4 \uB9B4\uB9AC\uC2A4", "\u603B\u91CA\u653E", "\u0E23\u0E35\u0E25\u0E35\u0E2A\u0E23\u0E27\u0E21"],
  "Intensidad en los tiempos del volumen": ["Velocity on amp EG times", "Intensidade nos tempos do volume", "V\xE9locit\xE9 sur les temps du volume", "Indarra bolumenaren denboretan", "\u0421\u0438\u043B\u0430 \u043D\u0430\u0436\u0430\u0442\u0438\u044F \u043D\u0430 \u0432\u0440\u0435\u043C\u044F \u0433\u0440\u043E\u043C\u043A\u043E\u0441\u0442\u0438", "\u30A2\u30F3\u30D7EG\u30BF\u30A4\u30E0\u3078\u306E\u30D9\u30ED\u30B7\u30C6\u30A3", "\uC570\uD504 EG \uD0C0\uC784\uC5D0 \uB300\uD55C \uBCA8\uB85C\uC2DC\uD2F0", "\u529B\u5EA6\u5BF9\u97F3\u91CF\u5305\u7EDC\u65F6\u95F4", "\u0E04\u0E27\u0E32\u0E21\u0E41\u0E23\u0E07\u0E15\u0E48\u0E2D\u0E40\u0E27\u0E25\u0E32\u0E40\u0E2D\u0E19\u0E40\u0E27\u0E42\u0E25\u0E1B\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  "Tecla en los tiempos del volumen": ["Key on amp EG times", "Tecla nos tempos do volume", "Touche sur les temps du volume", "Tekla bolumenaren denboretan", "\u041A\u043B\u0430\u0432\u0438\u0448\u0430 \u043D\u0430 \u0432\u0440\u0435\u043C\u044F \u0433\u0440\u043E\u043C\u043A\u043E\u0441\u0442\u0438", "\u30A2\u30F3\u30D7EG\u30BF\u30A4\u30E0\u3078\u306E\u30AD\u30FC", "\uC570\uD504 EG \uD0C0\uC784\uC5D0 \uB300\uD55C \uAC74\uBC18", "\u7434\u952E\u5BF9\u97F3\u91CF\u5305\u7EDC\u65F6\u95F4", "\u0E04\u0E35\u0E22\u0E4C\u0E15\u0E48\u0E2D\u0E40\u0E27\u0E25\u0E32\u0E40\u0E2D\u0E19\u0E40\u0E27\u0E42\u0E25\u0E1B\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  "Intensidad en los tiempos del filtro": ["Velocity on filter EG times", "Intensidade nos tempos do filtro", "V\xE9locit\xE9 sur les temps du filtre", "Indarra iragazkiaren denboretan", "\u0421\u0438\u043B\u0430 \u043D\u0430\u0436\u0430\u0442\u0438\u044F \u043D\u0430 \u0432\u0440\u0435\u043C\u044F \u0444\u0438\u043B\u044C\u0442\u0440\u0430", "\u30D5\u30A3\u30EB\u30BF\u30FCEG\u30BF\u30A4\u30E0\u3078\u306E\u30D9\u30ED\u30B7\u30C6\u30A3", "\uD544\uD130 EG \uD0C0\uC784\uC5D0 \uB300\uD55C \uBCA8\uB85C\uC2DC\uD2F0", "\u529B\u5EA6\u5BF9\u6EE4\u6CE2\u5668\u5305\u7EDC\u65F6\u95F4", "\u0E04\u0E27\u0E32\u0E21\u0E41\u0E23\u0E07\u0E15\u0E48\u0E2D\u0E40\u0E27\u0E25\u0E32\u0E40\u0E2D\u0E19\u0E40\u0E27\u0E42\u0E25\u0E1B\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C"],
  "Tecla en los tiempos del filtro": ["Key on filter EG times", "Tecla nos tempos do filtro", "Touche sur les temps du filtre", "Tekla iragazkiaren denboretan", "\u041A\u043B\u0430\u0432\u0438\u0448\u0430 \u043D\u0430 \u0432\u0440\u0435\u043C\u044F \u0444\u0438\u043B\u044C\u0442\u0440\u0430", "\u30D5\u30A3\u30EB\u30BF\u30FCEG\u30BF\u30A4\u30E0\u3078\u306E\u30AD\u30FC", "\uD544\uD130 EG \uD0C0\uC784\uC5D0 \uB300\uD55C \uAC74\uBC18", "\u7434\u952E\u5BF9\u6EE4\u6CE2\u5668\u5305\u7EDC\u65F6\u95F4", "\u0E04\u0E35\u0E22\u0E4C\u0E15\u0E48\u0E2D\u0E40\u0E27\u0E25\u0E32\u0E40\u0E2D\u0E19\u0E40\u0E27\u0E42\u0E25\u0E1B\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C"],
  A: ["A", "A", "A", "A", "A", "A", "A", "A", "A"],
  D: ["D", "D", "D", "D", "D", "D", "D", "D", "D"],
  S: ["S", "S", "S", "S", "S", "S", "S", "S", "S"],
  R: ["R", "R", "R", "R", "R", "R", "R", "R", "R"],
  x: ["x", "x", "x", "x", "x", "x", "x", "x", "x"],
  Inicio: ["Start", "In\xEDcio", "D\xE9but", "Hasiera", "\u041D\u0430\u0447\u0430\u043B\u043E", "\u30B9\u30BF\u30FC\u30C8", "\uC2DC\uC791", "\u8D77\u59CB", "\u0E40\u0E23\u0E34\u0E48\u0E21\u0E15\u0E49\u0E19"],
  Cima: ["Peak", "Pico", "Sommet", "Gailurra", "\u041F\u0438\u043A", "\u30D4\u30FC\u30AF", "\uD53C\uD06C", "\u5CF0\u503C", "\u0E08\u0E38\u0E14\u0E2A\u0E39\u0E07\u0E2A\u0E38\u0E14"],
  Final: ["End", "Final", "Fin", "Amaiera", "\u041A\u043E\u043D\u0435\u0446", "\u30A8\u30F3\u30C9", "\uB05D", "\u7ED3\u675F", "\u0E2A\u0E38\u0E14\u0E17\u0E49\u0E32\u0E22"],
  "F\xE1cil": ["Easy", "F\xE1cil", "Facile", "Erraza", "\u041F\u0440\u043E\u0441\u0442\u043E", "\u30A4\u30FC\u30B8\u30FC", "\uAC04\uD3B8", "\u7B80\u6613", "\u0E07\u0E48\u0E32\u0E22"],
  Control: ["Control", "Controle", "Contr\xF4le", "Kontrola", "\u0423\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0438\u0435", "\u30B3\u30F3\u30C8\u30ED\u30FC\u30EB", "\uCEE8\uD2B8\uB864", "\u63A7\u5236", "\u0E04\u0E27\u0E1A\u0E04\u0E38\u0E21"],
  Efectos: ["Effects", "Efeitos", "Effets", "Efektuak", "\u042D\u0444\u0444\u0435\u043A\u0442\u044B", "\u30A8\u30D5\u30A7\u30AF\u30C8", "\uC774\uD399\uD2B8", "\u6548\u679C", "\u0E40\u0E2D\u0E1F\u0E40\u0E1F\u0E01\u0E15\u0E4C"],
  Soplo: ["Breath", "Sopro", "Souffle", "Putza", "\u0414\u044B\u0445\u0430\u043D\u0438\u0435", "\u30D6\u30EC\u30B9", "\uBE0C\uB808\uC2A4", "\u5439\u594F", "\u0E25\u0E21\u0E40\u0E1B\u0E48\u0E32"],
  "Para una capa con la fuente \xABSoplo\xBB: el modelo del tubo y c\xF3mo se toca. La envolvente de Volumen es el soplo.": ["For a layer whose source is \u201CBreath\u201D: the tube model and how it is played. The Amp envelope is the breath.", "Para uma camada com a fonte \xABSopro\xBB: o modelo do tubo e como se toca. O envelope de Volume \xE9 o sopro.", "Pour une couche dont la source est \xAB Souffle \xBB : le mod\xE8le du tube et la fa\xE7on de jouer. L\u2019enveloppe de Volume est le souffle.", "\xABPutza\xBB iturria duen geruza baterako: hodiaren eredua eta nola jotzen den. Bolumenaren inguratzailea putza da.", "\u0414\u043B\u044F \u0441\u043B\u043E\u044F \u0441 \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A\u043E\u043C \xAB\u0414\u044B\u0445\u0430\u043D\u0438\u0435\xBB: \u043C\u043E\u0434\u0435\u043B\u044C \u0442\u0440\u0443\u0431\u044B \u0438 \u0441\u043F\u043E\u0441\u043E\u0431 \u0438\u0433\u0440\u044B. \u041E\u0433\u0438\u0431\u0430\u044E\u0449\u0430\u044F \u0433\u0440\u043E\u043C\u043A\u043E\u0441\u0442\u0438 \u2014 \u044D\u0442\u043E \u0434\u044B\u0445\u0430\u043D\u0438\u0435.", "\u30BD\u30FC\u30B9\u304C\u300C\u30D6\u30EC\u30B9\u300D\u306E\u30EC\u30A4\u30E4\u30FC\u7528:\u7BA1\u306E\u30E2\u30C7\u30EB\u3068\u594F\u6CD5\u3002\u30A2\u30F3\u30D7\u306E\u30A8\u30F3\u30D9\u30ED\u30FC\u30D7\u304C\u606F\u306B\u306A\u308A\u307E\u3059\u3002", "\uC18C\uC2A4\uAC00 \xAB\uBE0C\uB808\uC2A4\xBB\uC778 \uB808\uC774\uC5B4\uC6A9: \uAD00 \uBAA8\uB378\uACFC \uC5F0\uC8FC \uBC29\uC2DD. \uC570\uD504 \uC5D4\uBC8C\uB85C\uD504\uAC00 \uC228\uC785\uB2C8\uB2E4.", "\u7528\u4E8E\u6765\u6E90\u4E3A\u201C\u5439\u594F\u201D\u7684\u5C42\uFF1A\u7BA1\u7684\u6A21\u578B\u4E0E\u6F14\u594F\u65B9\u5F0F\u3002\u97F3\u91CF\u5305\u7EDC\u5373\u4E3A\u6C14\u606F\u3002", "\u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A\u0E40\u0E25\u0E40\u0E22\u0E2D\u0E23\u0E4C\u0E17\u0E35\u0E48\u0E21\u0E35\u0E41\u0E2B\u0E25\u0E48\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07 \xAB\u0E25\u0E21\u0E40\u0E1B\u0E48\u0E32\xBB: \u0E41\u0E1A\u0E1A\u0E08\u0E33\u0E25\u0E2D\u0E07\u0E17\u0E48\u0E2D\u0E41\u0E25\u0E30\u0E27\u0E34\u0E18\u0E35\u0E40\u0E25\u0E48\u0E19 \u0E40\u0E2D\u0E19\u0E40\u0E27\u0E42\u0E25\u0E1B\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E04\u0E37\u0E2D\u0E25\u0E21\u0E40\u0E1B\u0E48\u0E32"],
  Tubo: ["Tube", "Tubo", "Tube", "Hodia", "\u0422\u0440\u0443\u0431\u0430", "\u7BA1", "\uAD00", "\u7BA1", "\u0E17\u0E48\u0E2D"],
  "Interpretaci\xF3n": ["Playing", "Interpreta\xE7\xE3o", "Jeu", "Interpretazioa", "\u0418\u0441\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u0435", "\u594F\u6CD5", "\uC5F0\uC8FC", "\u6F14\u594F", "\u0E01\u0E32\u0E23\u0E40\u0E25\u0E48\u0E19"],
  "Realce de arm\xF3nicos": ["Harmonic enhancer", "Realce de harm\xF4nicos", "Rehausseur d\u2019harmoniques", "Harmonikoen indartzailea", "\u0423\u0441\u0438\u043B\u0438\u0442\u0435\u043B\u044C \u0433\u0430\u0440\u043C\u043E\u043D\u0438\u043A", "\u30CF\u30FC\u30E2\u30CB\u30C3\u30AF\u30FB\u30A8\u30F3\u30CF\u30F3\u30B5\u30FC", "\uD558\uBAA8\uB2C9 \uC778\uD578\uC11C", "\u8C10\u6CE2\u589E\u5F3A", "\u0E15\u0E31\u0E27\u0E40\u0E2A\u0E23\u0E34\u0E21\u0E2E\u0E32\u0E23\u0E4C\u0E21\u0E2D\u0E19\u0E34\u0E01"],
  Resonador: ["Resonator", "Ressonador", "R\xE9sonateur", "Erresonadorea", "\u0420\u0435\u0437\u043E\u043D\u0430\u0442\u043E\u0440", "\u30EC\u30BE\u30CD\u30FC\u30BF\u30FC", "\uB808\uC870\uB124\uC774\uD130", "\u5171\u9E23\u5668", "\u0E15\u0E31\u0E27\u0E2A\u0E31\u0E48\u0E19\u0E1E\u0E49\u0E2D\u0E07"],
  Cuerpo: ["Body", "Corpo", "Corps", "Gorputza", "\u041A\u043E\u0440\u043F\u0443\u0441", "\u30DC\u30C7\u30A3", "\uBC14\uB514", "\u7434\u4F53", "\u0E1A\u0E2D\u0E14\u0E35\u0E49"],
  Modelo: ["Model", "Modelo", "Mod\xE8le", "Eredua", "\u041C\u043E\u0434\u0435\u043B\u044C", "\u30E2\u30C7\u30EB", "\uBAA8\uB378", "\u6A21\u578B", "\u0E41\u0E1A\u0E1A\u0E08\u0E33\u0E25\u0E2D\u0E07"],
  "Extremo del tubo": ["Tube end", "Extremidade do tubo", "Extr\xE9mit\xE9 du tube", "Hodiaren muturra", "\u041A\u043E\u043D\u0435\u0446 \u0442\u0440\u0443\u0431\u044B", "\u7BA1\u306E\u7D42\u7AEF", "\uAD00 \uB05D", "\u7BA1\u7AEF", "\u0E1B\u0E25\u0E32\u0E22\u0E17\u0E48\u0E2D"],
  "Tubo de la ca\xF1a": ["Reed bore", "Tubo da palheta", "Perce de l\u2019anche", "Lingetaren hodia", "\u041A\u0430\u043D\u0430\u043B \u0442\u0440\u043E\u0441\u0442\u0438", "\u30EA\u30FC\u30C9\u306E\u7BA1", "\uB9AC\uB4DC \uAD00", "\u7C27\u7247\u7BA1\u4F53", "\u0E17\u0E48\u0E2D\u0E02\u0E2D\u0E07\u0E25\u0E34\u0E49\u0E19"],
  "Largo del tubo": ["Tube length", "Comprimento do tubo", "Longueur du tube", "Hodiaren luzera", "\u0414\u043B\u0438\u043D\u0430 \u0442\u0440\u0443\u0431\u044B", "\u7BA1\u306E\u9577\u3055", "\uAD00 \uAE38\uC774", "\u7BA1\u957F", "\u0E04\u0E27\u0E32\u0E21\u0E22\u0E32\u0E27\u0E17\u0E48\u0E2D"],
  "Nota del tubo": ["Tube note", "Nota do tubo", "Note du tube", "Hodiaren nota", "\u041D\u043E\u0442\u0430 \u0442\u0440\u0443\u0431\u044B", "\u7BA1\u306E\u97F3", "\uAD00 \uC74C", "\u7BA1\u7684\u97F3", "\u0E42\u0E19\u0E49\u0E15\u0E02\u0E2D\u0E07\u0E17\u0E48\u0E2D"],
  "Afinaci\xF3n del tubo": ["Tube tuning", "Afina\xE7\xE3o do tubo", "Accord du tube", "Hodiaren afinazioa", "\u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0430 \u0442\u0440\u0443\u0431\u044B", "\u7BA1\u306E\u30C1\u30E5\u30FC\u30CB\u30F3\u30B0", "\uAD00 \uD29C\uB2DD", "\u7BA1\u7684\u8C03\u97F3", "\u0E01\u0E32\u0E23\u0E08\u0E39\u0E19\u0E17\u0E48\u0E2D"],
  "Desv\xEDo de la nota": ["Note bend", "Desvio da nota", "Inflexion de la note", "Notaren desbideratzea", "\u041E\u0442\u043A\u043B\u043E\u043D\u0435\u043D\u0438\u0435 \u043D\u043E\u0442\u044B", "\u30CE\u30FC\u30C8\u306E\u30D9\u30F3\u30C9", "\uC74C \uBCA4\uB4DC", "\u97F3\u9AD8\u5F2F\u66F2", "\u0E01\u0E32\u0E23\u0E40\u0E1A\u0E19\u0E42\u0E19\u0E49\u0E15"],
  "Desv\xEDo al sostener": ["Bend while held", "Desvio ao sustentar", "Inflexion en tenue", "Desbideratzea eustean", "\u041E\u0442\u043A\u043B\u043E\u043D\u0435\u043D\u0438\u0435 \u043F\u0440\u0438 \u0443\u0434\u0435\u0440\u0436\u0430\u043D\u0438\u0438", "\u4FDD\u6301\u4E2D\u306E\u30D9\u30F3\u30C9", "\uC720\uC9C0 \uC911 \uBCA4\uB4DC", "\u4FDD\u6301\u65F6\u5F2F\u97F3", "\u0E40\u0E1A\u0E19\u0E02\u0E13\u0E30\u0E04\u0E49\u0E32\u0E07\u0E42\u0E19\u0E49\u0E15"],
  Desv\u00EDo: ["Bend", "Desvio", "Inflexion", "Desbideratzea", "\u041E\u0442\u043A\u043B\u043E\u043D\u0435\u043D\u0438\u0435", "\u30D9\u30F3\u30C9", "\uBCA4\uB4DC", "\u5F2F\u97F3", "\u0E01\u0E32\u0E23\u0E40\u0E1A\u0E19"],
  "Tiempo del desv\xEDo": ["Bend time", "Tempo do desvio", "Temps de l\u2019inflexion", "Desbideratzearen denbora", "\u0412\u0440\u0435\u043C\u044F \u043E\u0442\u043A\u043B\u043E\u043D\u0435\u043D\u0438\u044F", "\u30D9\u30F3\u30C9\u306E\u30BF\u30A4\u30E0", "\uBCA4\uB4DC \uD0C0\uC784", "\u5F2F\u97F3\u65F6\u95F4", "\u0E40\u0E27\u0E25\u0E32\u0E01\u0E32\u0E23\u0E40\u0E1A\u0E19"],
  "Desv\xEDo al final": ["Bend at the end", "Desvio no final", "Inflexion \xE0 la fin", "Desbideratzea amaieran", "\u041E\u0442\u043A\u043B\u043E\u043D\u0435\u043D\u0438\u0435 \u0432 \u043A\u043E\u043D\u0446\u0435", "\u7D42\u308F\u308A\u306E\u30D9\u30F3\u30C9", "\uB05D \uBCA4\uB4DC", "\u7ED3\u5C3E\u5F2F\u97F3", "\u0E40\u0E1A\u0E19\u0E15\u0E2D\u0E19\u0E17\u0E49\u0E32\u0E22"],
  "Al final": ["At the end", "No final", "\xC0 la fin", "Amaieran", "\u0412 \u043A\u043E\u043D\u0446\u0435", "\u7D42\u308F\u308A", "\uB05D", "\u7ED3\u5C3E", "\u0E15\u0E2D\u0E19\u0E17\u0E49\u0E32\u0E22"],
  Inestabilidad: ["Instability", "Instabilidade", "Instabilit\xE9", "Ezegonkortasuna", "\u041D\u0435\u0441\u0442\u0430\u0431\u0438\u043B\u044C\u043D\u043E\u0441\u0442\u044C", "\u4E0D\u5B89\u5B9A\u3055", "\uBD88\uC548\uC815\uC131", "\u4E0D\u7A33\u5B9A\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E44\u0E21\u0E48\u0E19\u0E34\u0E48\u0E07"],
  "Velocidad de la inestabilidad": ["Instability rate", "Velocidade da instabilidade", "Vitesse de l\u2019instabilit\xE9", "Ezegonkortasunaren abiadura", "\u0421\u043A\u043E\u0440\u043E\u0441\u0442\u044C \u043D\u0435\u0441\u0442\u0430\u0431\u0438\u043B\u044C\u043D\u043E\u0441\u0442\u0438", "\u4E0D\u5B89\u5B9A\u3055\u306E\u901F\u3055", "\uBD88\uC548\uC815 \uC18D\uB3C4", "\u4E0D\u7A33\u5B9A\u901F\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E40\u0E23\u0E47\u0E27\u0E02\u0E2D\u0E07\u0E04\u0E27\u0E32\u0E21\u0E44\u0E21\u0E48\u0E19\u0E34\u0E48\u0E07"],
  "Tercer parcial": ["Third partial", "Terceiro parcial", "Troisi\xE8me partiel", "Hirugarren partziala", "\u0422\u0440\u0435\u0442\u0438\u0439 \u043E\u0431\u0435\u0440\u0442\u043E\u043D", "\u7B2C3\u500D\u97F3", "\uC81C3 \uBC30\uC74C", "\u7B2C\u4E09\u5206\u97F3", "\u0E42\u0E2D\u0E40\u0E27\u0E2D\u0E23\u0E4C\u0E42\u0E17\u0E19\u0E17\u0E35\u0E48\u0E2A\u0E32\u0E21"],
  Tercero: ["Third", "Terceiro", "Troisi\xE8me", "Hirugarrena", "\u0422\u0440\u0435\u0442\u0438\u0439", "\u7B2C3", "\uC81C3", "\u7B2C\u4E09", "\u0E17\u0E35\u0E48\u0E2A\u0E32\u0E21"],
  "Medidas del tubo": ["Tube measurements", "Medidas do tubo", "Mesures du tube", "Hodiaren neurriak", "\u0420\u0430\u0437\u043C\u0435\u0440\u044B \u0442\u0440\u0443\u0431\u044B", "\u7BA1\u306E\u5BF8\u6CD5", "\uAD00 \uCE58\uC218", "\u7BA1\u7684\u5C3A\u5BF8", "\u0E02\u0E19\u0E32\u0E14\u0E02\u0E2D\u0E07\u0E17\u0E48\u0E2D"],
  "Forma del tubo": ["Tube shape", "Forma do tubo", "Forme du tube", "Hodiaren forma", "\u0424\u043E\u0440\u043C\u0430 \u0442\u0440\u0443\u0431\u044B", "\u7BA1\u306E\u5F62", "\uAD00 \uBAA8\uC591", "\u7BA1\u7684\u5F62\u72B6", "\u0E23\u0E39\u0E1B\u0E17\u0E23\u0E07\u0E17\u0E48\u0E2D"],
  Simple: ["Simple", "Simples", "Simple", "Sinplea", "\u041F\u0440\u043E\u0441\u0442\u0430\u044F", "\u30B7\u30F3\u30D7\u30EB", "\uB2E8\uC21C", "\u7B80\u5355", "\u0E41\u0E1A\u0E1A\u0E07\u0E48\u0E32\u0E22"],
  "Con medidas": ["Measured", "Com medidas", "Avec mesures", "Neurriekin", "\u041F\u043E \u0440\u0430\u0437\u043C\u0435\u0440\u0430\u043C", "\u5BF8\u6CD5\u3042\u308A", "\uCE58\uC218 \uC9C0\uC815", "\u6309\u5C3A\u5BF8", "\u0E15\u0E32\u0E21\u0E02\u0E19\u0E32\u0E14"],
  "Largo desde": ["Length from", "Comprimento a partir de", "Longueur selon", "Luzera nondik", "\u0414\u043B\u0438\u043D\u0430 \u043F\u043E", "\u9577\u3055\u306E\u57FA\u6E96", "\uAE38\uC774 \uAE30\uC900", "\u957F\u5EA6\u4F9D\u636E", "\u0E04\u0E27\u0E32\u0E21\u0E22\u0E32\u0E27\u0E08\u0E32\u0E01"],
  "La nota": ["The note", "A nota", "La note", "Nota", "\u041D\u043E\u0442\u0435", "\u97F3", "\uC74C", "\u97F3\u9AD8", "\u0E42\u0E19\u0E49\u0E15"],
  "El largo": ["The length", "O comprimento", "La longueur", "Luzera", "\u0414\u043B\u0438\u043D\u0435", "\u9577\u3055", "\uAE38\uC774", "\u957F\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E22\u0E32\u0E27"],
  "Largo del tubo recto": ["Straight tube length", "Comprimento do tubo reto", "Longueur du tube droit", "Hodi zuzenaren luzera", "\u0414\u043B\u0438\u043D\u0430 \u043F\u0440\u044F\u043C\u043E\u0439 \u0442\u0440\u0443\u0431\u044B", "\u76F4\u7BA1\u306E\u9577\u3055", "\uC9C1\uAD00 \uAE38\uC774", "\u76F4\u7BA1\u957F\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E22\u0E32\u0E27\u0E17\u0E48\u0E2D\u0E15\u0E23\u0E07"],
  "Di\xE1metro del tubo": ["Tube diameter", "Di\xE2metro do tubo", "Diam\xE8tre du tube", "Hodiaren diametroa", "\u0414\u0438\u0430\u043C\u0435\u0442\u0440 \u0442\u0440\u0443\u0431\u044B", "\u7BA1\u306E\u76F4\u5F84", "\uAD00 \uC9C0\uB984", "\u7BA1\u7684\u76F4\u5F84", "\u0E40\u0E2A\u0E49\u0E19\u0E1C\u0E48\u0E32\u0E19\u0E28\u0E39\u0E19\u0E22\u0E4C\u0E01\u0E25\u0E32\u0E07\u0E17\u0E48\u0E2D"],
  Di\u00E1metro: ["Diameter", "Di\xE2metro", "Diam\xE8tre", "Diametroa", "\u0414\u0438\u0430\u043C\u0435\u0442\u0440", "\u76F4\u5F84", "\uC9C0\uB984", "\u76F4\u5F84", "\u0E40\u0E2A\u0E49\u0E19\u0E1C\u0E48\u0E32\u0E19\u0E28\u0E39\u0E19\u0E22\u0E4C\u0E01\u0E25\u0E32\u0E07"],
  "Largo del cacho": ["Horn length", "Comprimento do chifre", "Longueur de la corne", "Adarraren luzera", "\u0414\u043B\u0438\u043D\u0430 \u0440\u043E\u0433\u0430", "\u89D2\u306E\u9577\u3055", "\uBFD4 \uAE38\uC774", "\u725B\u89D2\u957F\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E22\u0E32\u0E27\u0E40\u0E02\u0E32"],
  "Boca del cacho": ["Horn mouth", "Boca do chifre", "Pavillon de la corne", "Adarraren ahoa", "\u0420\u0430\u0441\u0442\u0440\u0443\u0431 \u0440\u043E\u0433\u0430", "\u89D2\u306E\u53E3", "\uBFD4 \uC785\uAD6C", "\u725B\u89D2\u53E3\u5F84", "\u0E1B\u0E32\u0E01\u0E40\u0E02\u0E32"],
  "Curva del cacho": ["Horn flare", "Curva do chifre", "\xC9vasement de la corne", "Adarraren kurba", "\u0418\u0437\u0433\u0438\u0431 \u0440\u043E\u0433\u0430", "\u89D2\u306E\u5E83\u304C\u308A", "\uBFD4 \uBC8C\uC5B4\uC9D0", "\u725B\u89D2\u5F27\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E1A\u0E32\u0E19\u0E02\u0E2D\u0E07\u0E40\u0E02\u0E32"],
  Curva: ["Flare", "Curva", "\xC9vasement", "Kurba", "\u0418\u0437\u0433\u0438\u0431", "\u5E83\u304C\u308A", "\uBC8C\uC5B4\uC9D0", "\u5F27\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E1A\u0E32\u0E19"],
  Enrollado: ["Coiling", "Enrolado", "Enroulement", "Bilduta", "\u0421\u0432\u0451\u0440\u043D\u0443\u0442\u043E\u0441\u0442\u044C", "\u5DFB\u304D", "\uAC10\uAE40", "\u76D8\u7ED5", "\u0E01\u0E32\u0E23\u0E02\u0E14"],
  Espiral: ["Spiral", "Espiral", "Spirale", "Espirala", "\u0421\u043F\u0438\u0440\u0430\u043B\u044C", "\u6E26\u5DFB\u304D", "\uB098\uC120", "\u87BA\u65CB", "\u0E40\u0E01\u0E25\u0E35\u0E22\u0E27"],
  \u00D3valo: ["Oval", "Oval", "Ovale", "Obalua", "\u041E\u0432\u0430\u043B", "\u6955\u5186", "\uD0C0\uC6D0", "\u692D\u5706", "\u0E27\u0E07\u0E23\u0E35"],
  Vueltas: ["Turns", "Voltas", "Tours", "Birak", "\u0412\u0438\u0442\u043A\u0438", "\u5DFB\u304D\u6570", "\uAC10\uC740 \uC218", "\u5708\u6570", "\u0E08\u0E33\u0E19\u0E27\u0E19\u0E23\u0E2D\u0E1A"],
  "Sentido del aire": ["Air direction", "Sentido do ar", "Sens de l\u2019air", "Airearen norabidea", "\u041D\u0430\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0438\u0435 \u0432\u043E\u0437\u0434\u0443\u0445\u0430", "\u606F\u306E\u5411\u304D", "\uACF5\uAE30 \uBC29\uD5A5", "\u6C14\u6D41\u65B9\u5411", "\u0E17\u0E34\u0E28\u0E17\u0E32\u0E07\u0E25\u0E21"],
  Soplado: ["Blown", "Soprado", "Souffl\xE9", "Putz eginda", "\u0412\u044B\u0434\u043E\u0445", "\u5439\u304F", "\uBD88\uAE30", "\u5439\u6C14", "\u0E40\u0E1B\u0E48\u0E32"],
  Aspirado: ["Inhaled", "Aspirado", "Aspir\xE9", "Arnasa hartuta", "\u0412\u0434\u043E\u0445", "\u5438\u3046", "\uB4E4\uC774\uC26C\uAE30", "\u5438\u6C14", "\u0E2A\u0E39\u0E14"],
  Cacho: ["Horn", "Chifre", "Corne", "Adarra", "\u0420\u043E\u0433", "\u89D2", "\uBFD4", "\u725B\u89D2", "\u0E40\u0E02\u0E32"],
  "Materiales:": ["Materials:", "Materiais:", "Mat\xE9riaux :", "Materialak:", "\u041C\u0430\u0442\u0435\u0440\u0438\u0430\u043B\u044B:", "\u7D20\u6750:", "\uC7AC\uB8CC:", "\u6750\u6599\uFF1A", "\u0E27\u0E31\u0E2A\u0E14\u0E38:"],
  "Ca\xF1er\xEDa de gas": ["Gas pipe", "Cano de g\xE1s", "Tuyau de gaz", "Gas-hodia", "\u0413\u0430\u0437\u043E\u0432\u0430\u044F \u0442\u0440\u0443\u0431\u0430", "\u30AC\u30B9\u7BA1", "\uAC00\uC2A4\uAD00", "\u71C3\u6C14\u7BA1", "\u0E17\u0E48\u0E2D\u0E41\u0E01\u0E4A\u0E2A"],
  "Ca\xF1er\xEDa de agua": ["Water pipe", "Cano de \xE1gua", "Tuyau d\u2019eau", "Ur-hodia", "\u0412\u043E\u0434\u043E\u043F\u0440\u043E\u0432\u043E\u0434\u043D\u0430\u044F \u0442\u0440\u0443\u0431\u0430", "\u6C34\u9053\u7BA1", "\uC218\uB3C4\uAD00", "\u6C34\u7BA1", "\u0E17\u0E48\u0E2D\u0E1B\u0E23\u0E30\u0E1B\u0E32"],
  "Cacho de cabra": ["Goat horn", "Chifre de cabra", "Corne de ch\xE8vre", "Ahuntz-adarra", "\u041A\u043E\u0437\u0438\u0439 \u0440\u043E\u0433", "\u30E4\u30AE\u306E\u89D2", "\uC5FC\uC18C \uBFD4", "\u5C71\u7F8A\u89D2", "\u0E40\u0E02\u0E32\u0E41\u0E1E\u0E30"],
  "Cacho de vaca": ["Cow horn", "Chifre de vaca", "Corne de vache", "Behi-adarra", "\u041A\u043E\u0440\u043E\u0432\u0438\u0439 \u0440\u043E\u0433", "\u725B\u306E\u89D2", "\uC18C\uBFD4", "\u725B\u89D2", "\u0E40\u0E02\u0E32\u0E27\u0E31\u0E27"],
  "Tallo de \xF1olki\xF1": ["\xD1olki\xF1 stalk", "Talo de \xF1olki\xF1", "Tige de \xF1olki\xF1", "\xD1olki\xF1 zurtoina", "\u0421\u0442\u0435\u0431\u0435\u043B\u044C \u043D\u044C\u043E\u043B\u044C\u043A\u0438\u043D\u044F", "\u30CB\u30E7\u30EB\u30AD\u30F3\u306E\u830E", "\uB1F0\uD0A8 \uC904\uAE30", "\xF1olki\xF1 \u830E", "\u0E25\u0E33\u0E15\u0E49\u0E19\u0E0D\u0E2D\u0E25\u0E01\u0E34\u0E0D"],
  "Cono de hoja": ["Leaf cone", "Cone de folha", "C\xF4ne de feuille", "Hosto-kono", "\u041A\u043E\u043D\u0443\u0441 \u0438\u0437 \u043B\u0438\u0441\u0442\u0430", "\u8449\u306E\u5186\u9310", "\uC78E \uC6D0\uBFD4", "\u53F6\u5377\u9525", "\u0E01\u0E23\u0E27\u0E22\u0E43\u0E1A\u0E44\u0E21\u0E49"],
  "Largo 1,5 m": ["Length 1.5 m", "Comprimento 1,5 m", "Longueur 1,5 m", "Luzera 1,5 m", "\u0414\u043B\u0438\u043D\u0430 1,5 \u043C", "\u9577\u3055 1.5 m", "\uAE38\uC774 1.5 m", "\u957F\u5EA6 1.5 \u7C73", "\u0E22\u0E32\u0E27 1.5 \u0E21."],
  "Largo 2 m": ["Length 2 m", "Comprimento 2 m", "Longueur 2 m", "Luzera 2 m", "\u0414\u043B\u0438\u043D\u0430 2 \u043C", "\u9577\u3055 2 m", "\uAE38\uC774 2 m", "\u957F\u5EA6 2 \u7C73", "\u0E22\u0E32\u0E27 2 \u0E21."],
  "Pared del tubo": ["Tube wall", "Parede do tubo", "Paroi du tube", "Hodiaren horma", "\u0421\u0442\u0435\u043D\u043A\u0430 \u0442\u0440\u0443\u0431\u044B", "\u7BA1\u306E\u58C1", "\uAD00 \uBCBD", "\u7BA1\u58C1", "\u0E1C\u0E19\u0E31\u0E07\u0E17\u0E48\u0E2D"],
  Pared: ["Wall", "Parede", "Paroi", "Horma", "\u0421\u0442\u0435\u043D\u043A\u0430", "\u58C1", "\uBCBD", "\u7BA1\u58C1", "\u0E1C\u0E19\u0E31\u0E07"],
  "Vibrato del labio": ["Lip vibrato", "Vibrato do l\xE1bio", "Vibrato des l\xE8vres", "Ezpainaren bibratoa", "\u0412\u0438\u0431\u0440\u0430\u0442\u043E \u0433\u0443\u0431", "\u5507\u306E\u30D3\u30D6\u30E9\u30FC\u30C8", "\uC785\uC220 \uBE44\uBE0C\uB77C\uD1A0", "\u5634\u5507\u98A4\u97F3", "\u0E44\u0E27\u0E40\u0E1A\u0E23\u0E42\u0E15\u0E23\u0E34\u0E21\u0E1D\u0E35\u0E1B\u0E32\u0E01"],
  Vibrato: ["Vibrato", "Vibrato", "Vibrato", "Bibratoa", "\u0412\u0438\u0431\u0440\u0430\u0442\u043E", "\u30D3\u30D6\u30E9\u30FC\u30C8", "\uBE44\uBE0C\uB77C\uD1A0", "\u98A4\u97F3", "\u0E44\u0E27\u0E40\u0E1A\u0E23\u0E42\u0E15"],
  "Velocidad del vibrato": ["Vibrato rate", "Velocidade do vibrato", "Vitesse du vibrato", "Bibratoaren abiadura", "\u0421\u043A\u043E\u0440\u043E\u0441\u0442\u044C \u0432\u0438\u0431\u0440\u0430\u0442\u043E", "\u30D3\u30D6\u30E9\u30FC\u30C8\u306E\u901F\u3055", "\uBE44\uBE0C\uB77C\uD1A0 \uC18D\uB3C4", "\u98A4\u97F3\u901F\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E40\u0E23\u0E47\u0E27\u0E44\u0E27\u0E40\u0E1A\u0E23\u0E42\u0E15"],
  "Vel. vibrato": ["Vib. rate", "Vel. vibrato", "Vit. vibrato", "Bibr. abiad.", "\u0421\u043A\u043E\u0440. \u0432\u0438\u0431.", "\u30D3\u30D6\u901F\u3055", "\uBE44\uBE0C \uC18D\uB3C4", "\u98A4\u97F3\u901F", "\u0E04\u0E27\u0E32\u0E21\u0E40\u0E23\u0E47\u0E27\u0E44\u0E27\u0E40\u0E1A\u0E23\u0E42\u0E15"],
  "Vibrato al tempo": ["Vibrato to tempo", "Vibrato no andamento", "Vibrato au tempo", "Bibratoa tempora", "\u0412\u0438\u0431\u0440\u0430\u0442\u043E \u043F\u043E \u0442\u0435\u043C\u043F\u0443", "\u30D3\u30D6\u30E9\u30FC\u30C8\u3092\u30C6\u30F3\u30DD\u306B", "\uD15C\uD3EC\uC5D0 \uB9DE\uCD98 \uBE44\uBE0C\uB77C\uD1A0", "\u98A4\u97F3\u8DDF\u968F\u901F\u5EA6", "\u0E44\u0E27\u0E40\u0E1A\u0E23\u0E42\u0E15\u0E15\u0E32\u0E21\u0E08\u0E31\u0E07\u0E2B\u0E27\u0E30"],
  "Al tempo": ["Sync", "No andamento", "Au tempo", "Tempora", "\u041F\u043E \u0442\u0435\u043C\u043F\u0443", "\u30C6\u30F3\u30DD", "\uD15C\uD3EC", "\u8DDF\u968F\u901F\u5EA6", "\u0E15\u0E32\u0E21\u0E08\u0E31\u0E07\u0E2B\u0E27\u0E30"],
  Libre: ["Free", "Livre", "Libre", "Librea", "\u0421\u0432\u043E\u0431\u043E\u0434\u043D\u043E", "\u30D5\u30EA\u30FC", "\uC790\uC720", "\u81EA\u7531", "\u0E2D\u0E34\u0E2A\u0E23\u0E30"],
  "1/8 tresillo": ["1/8 triplet", "1/8 tercina", "1/8 triolet", "1/8 hirukotea", "1/8 \u0442\u0440\u0438\u043E\u043B\u044C", "1/8 \u4E09\u9023\u7B26", "1/8 \uC14B\uC787\uB2E8\uC74C\uD45C", "1/8 \u4E09\u8FDE\u97F3", "1/8 \u0E17\u0E23\u0E34\u0E1B\u0E40\u0E25\u0E47\u0E15"],
  "1/16 tresillo": ["1/16 triplet", "1/16 tercina", "1/16 triolet", "1/16 hirukotea", "1/16 \u0442\u0440\u0438\u043E\u043B\u044C", "1/16 \u4E09\u9023\u7B26", "1/16 \uC14B\uC787\uB2E8\uC74C\uD45C", "1/16 \u4E09\u8FDE\u97F3", "1/16 \u0E17\u0E23\u0E34\u0E1B\u0E40\u0E25\u0E47\u0E15"],
  "Irregularidad del vibrato": ["Vibrato irregularity", "Irregularidade do vibrato", "Irr\xE9gularit\xE9 du vibrato", "Bibratoaren irregulartasuna", "\u041D\u0435\u0440\u043E\u0432\u043D\u043E\u0441\u0442\u044C \u0432\u0438\u0431\u0440\u0430\u0442\u043E", "\u30D3\u30D6\u30E9\u30FC\u30C8\u306E\u3080\u3089", "\uBE44\uBE0C\uB77C\uD1A0 \uBD88\uADDC\uCE59\uC131", "\u98A4\u97F3\u4E0D\u89C4\u5219\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E44\u0E21\u0E48\u0E2A\u0E21\u0E48\u0E33\u0E40\u0E2A\u0E21\u0E2D\u0E02\u0E2D\u0E07\u0E44\u0E27\u0E40\u0E1A\u0E23\u0E42\u0E15"],
  Irregular: ["Irregular", "Irregular", "Irr\xE9gulier", "Irregularra", "\u041D\u0435\u0440\u043E\u0432\u043D\u043E", "\u3080\u3089", "\uBD88\uADDC\uCE59", "\u4E0D\u89C4\u5219", "\u0E44\u0E21\u0E48\u0E2A\u0E21\u0E48\u0E33\u0E40\u0E2A\u0E21\u0E2D"],
  "Vibrato que se afloja": ["Vibrato that relaxes", "Vibrato que afrouxa", "Vibrato qui se rel\xE2che", "Lasaitzen den bibratoa", "\u041E\u0441\u043B\u0430\u0431\u0435\u0432\u0430\u044E\u0449\u0435\u0435 \u0432\u0438\u0431\u0440\u0430\u0442\u043E", "\u7DE9\u3080\u30D3\u30D6\u30E9\u30FC\u30C8", "\uD480\uC5B4\uC9C0\uB294 \uBE44\uBE0C\uB77C\uD1A0", "\u9010\u6E10\u653E\u677E\u7684\u98A4\u97F3", "\u0E44\u0E27\u0E40\u0E1A\u0E23\u0E42\u0E15\u0E17\u0E35\u0E48\u0E1C\u0E48\u0E2D\u0E19\u0E25\u0E07"],
  "Se afloja": ["Relaxes", "Afrouxa", "Se rel\xE2che", "Lasaitzen da", "\u041E\u0441\u043B\u0430\u0431\u0435\u0432\u0430\u0435\u0442", "\u7DE9\u3080", "\uD480\uC5B4\uC9D0", "\u653E\u677E", "\u0E1C\u0E48\u0E2D\u0E19\u0E25\u0E07"],
  "Salto del labio al cambiar": ["Lip jump on change", "Salto do l\xE1bio ao mudar", "Saut des l\xE8vres au changement", "Ezpainaren jauzia aldatzean", "\u0421\u043A\u0430\u0447\u043E\u043A \u0433\u0443\u0431 \u043F\u0440\u0438 \u0441\u043C\u0435\u043D\u0435", "\u5207\u308A\u66FF\u3048\u6642\u306E\u5507\u306E\u8DF3\u306D", "\uBC14\uB014 \uB54C \uC785\uC220 \uB3C4\uC57D", "\u6362\u97F3\u65F6\u5634\u5507\u8DF3\u52A8", "\u0E23\u0E34\u0E21\u0E1D\u0E35\u0E1B\u0E32\u0E01\u0E01\u0E23\u0E30\u0E42\u0E14\u0E14\u0E40\u0E21\u0E37\u0E48\u0E2D\u0E40\u0E1B\u0E25\u0E35\u0E48\u0E22\u0E19\u0E42\u0E19\u0E49\u0E15"],
  "Salto lab.": ["Lip jump", "Salto l\xE1b.", "Saut l\xE8v.", "Ezp. jauzia", "\u0421\u043A\u0430\u0447\u043E\u043A \u0433\u0443\u0431", "\u5507\u306E\u8DF3\u306D", "\uC785\uC220 \uB3C4\uC57D", "\u5507\u8DF3", "\u0E23\u0E34\u0E21\u0E1D\u0E35\u0E1B\u0E32\u0E01\u0E01\u0E23\u0E30\u0E42\u0E14\u0E14"],
  "Tiempo del salto del labio": ["Lip jump time", "Tempo do salto do l\xE1bio", "Dur\xE9e du saut des l\xE8vres", "Ezpainaren jauziaren denbora", "\u0412\u0440\u0435\u043C\u044F \u0441\u043A\u0430\u0447\u043A\u0430 \u0433\u0443\u0431", "\u5507\u306E\u8DF3\u306D\u306E\u6642\u9593", "\uC785\uC220 \uB3C4\uC57D \uC2DC\uAC04", "\u5634\u5507\u8DF3\u52A8\u65F6\u95F4", "\u0E40\u0E27\u0E25\u0E32\u0E23\u0E34\u0E21\u0E1D\u0E35\u0E1B\u0E32\u0E01\u0E01\u0E23\u0E30\u0E42\u0E14\u0E14"],
  "T. salto": ["Jump time", "T. salto", "D. saut", "Jauzi d.", "\u0412\u0440. \u0441\u043A\u0430\u0447\u043A\u0430", "\u8DF3\u306D\u6642\u9593", "\uB3C4\uC57D \uC2DC\uAC04", "\u8DF3\u52A8\u65F6\u95F4", "\u0E40\u0E27\u0E25\u0E32\u0E01\u0E23\u0E30\u0E42\u0E14\u0E14"],
  "Labio al apagarse": ["Lip as it fades", "L\xE1bio ao apagar-se", "L\xE8vres en s\u2019\xE9teignant", "Ezpaina itzaltzean", "\u0413\u0443\u0431\u044B \u043F\u0440\u0438 \u0437\u0430\u0442\u0443\u0445\u0430\u043D\u0438\u0438", "\u6D88\u3048\u308B\u3068\u304D\u306E\u5507", "\uC0AC\uB77C\uC9C8 \uB54C \uC785\uC220", "\u6D88\u5931\u65F6\u7684\u5634\u5507", "\u0E23\u0E34\u0E21\u0E1D\u0E35\u0E1B\u0E32\u0E01\u0E15\u0E2D\u0E19\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E08\u0E32\u0E07"],
  "Al apagarse": ["Fading", "Ao apagar", "En s\u2019\xE9teignant", "Itzaltzean", "\u041F\u0440\u0438 \u0437\u0430\u0442\u0443\u0445\u0430\u043D\u0438\u0438", "\u6D88\u3048\u308B\u3068\u304D", "\uC0AC\uB77C\uC9C8 \uB54C", "\u6D88\u5931\u65F6", "\u0E15\u0E2D\u0E19\u0E08\u0E32\u0E07"],
  "Vibrato al buscar la nota": ["Vibrato while finding the note", "Vibrato ao procurar a nota", "Vibrato en cherchant la note", "Bibratoa nota bilatzean", "\u0412\u0438\u0431\u0440\u0430\u0442\u043E \u043F\u0440\u0438 \u043F\u043E\u0438\u0441\u043A\u0435 \u043D\u043E\u0442\u044B", "\u97F3\u3092\u63A2\u3059\u3068\u304D\u306E\u30D3\u30D6\u30E9\u30FC\u30C8", "\uC74C\uC744 \uCC3E\uC744 \uB54C \uBE44\uBE0C\uB77C\uD1A0", "\u5BFB\u97F3\u65F6\u7684\u98A4\u97F3", "\u0E44\u0E27\u0E40\u0E1A\u0E23\u0E42\u0E15\u0E15\u0E2D\u0E19\u0E2B\u0E32\u0E42\u0E19\u0E49\u0E15"],
  "Al buscar": ["Finding", "Ao procurar", "En cherchant", "Bilatzean", "\u041F\u0440\u0438 \u043F\u043E\u0438\u0441\u043A\u0435", "\u63A2\u3059\u3068\u304D", "\uCC3E\uC744 \uB54C", "\u5BFB\u97F3\u65F6", "\u0E15\u0E2D\u0E19\u0E2B\u0E32"],
  "Labio partido": ["Split lip", "L\xE1bio partido", "L\xE8vre partag\xE9e", "Ezpain zatitua", "\u0420\u0430\u0441\u0449\u0435\u043F\u043B\u0451\u043D\u043D\u0430\u044F \u0433\u0443\u0431\u0430", "\u5272\u308C\u305F\u5507", "\uAC08\uB77C\uC9C4 \uC785\uC220", "\u5206\u88C2\u7684\u5634\u5507", "\u0E23\u0E34\u0E21\u0E1D\u0E35\u0E1B\u0E32\u0E01\u0E41\u0E22\u0E01"],
  Partido: ["Split", "Partido", "Partag\xE9e", "Zatitua", "\u0420\u0430\u0441\u0449\u0435\u043F.", "\u5272\u308C", "\uAC08\uB77C\uC9D0", "\u5206\u88C2", "\u0E41\u0E22\u0E01"],
  "Desafinado al llegar": ["Out of tune on arrival", "Desafinado ao chegar", "D\xE9saccord\xE9 en arrivant", "Desafinatua iristean", "\u0420\u0430\u0441\u0441\u0442\u0440\u043E\u0435\u043D\u043D\u043E\u0441\u0442\u044C \u043F\u0440\u0438 \u043F\u043E\u0434\u0445\u043E\u0434\u0435", "\u7740\u5730\u6642\u306E\u97F3\u7A0B\u306E\u305A\u308C", "\uB3C4\uCC29\uD560 \uB54C \uC74C\uC815 \uC5B4\uAE0B\uB0A8", "\u5230\u8FBE\u65F6\u7684\u8D70\u97F3", "\u0E40\u0E1E\u0E35\u0E49\u0E22\u0E19\u0E15\u0E2D\u0E19\u0E21\u0E32\u0E16\u0E36\u0E07\u0E42\u0E19\u0E49\u0E15"],
  "Al llegar": ["On arrival", "Ao chegar", "En arrivant", "Iristean", "\u041F\u0440\u0438 \u043F\u043E\u0434\u0445\u043E\u0434\u0435", "\u7740\u5730\u6642", "\uB3C4\uCC29\uD560 \uB54C", "\u5230\u8FBE\u65F6", "\u0E15\u0E2D\u0E19\u0E21\u0E32\u0E16\u0E36\u0E07"],
  "Llega desde": ["Arrives from", "Chega de", "Arrive par", "Nondik iristen da", "\u041F\u043E\u0434\u0445\u043E\u0434", "\u8FD1\u3065\u304F\u65B9\u5411", "\uB4E4\uC5B4\uC624\uB294 \uBC29\uD5A5", "\u4ECE\u54EA\u8FB9\u5230\u8FBE", "\u0E21\u0E32\u0E08\u0E32\u0E01"],
  Abajo: ["Below", "Baixo", "En dessous", "Behetik", "\u0421\u043D\u0438\u0437\u0443", "\u4E0B\u304B\u3089", "\uC544\uB798\uC5D0\uC11C", "\u4ECE\u4E0B\u65B9", "\u0E14\u0E49\u0E32\u0E19\u0E25\u0E48\u0E32\u0E07"],
  Arriba: ["Above", "Cima", "Au-dessus", "Goitik", "\u0421\u0432\u0435\u0440\u0445\u0443", "\u4E0A\u304B\u3089", "\uC704\uC5D0\uC11C", "\u4ECE\u4E0A\u65B9", "\u0E14\u0E49\u0E32\u0E19\u0E1A\u0E19"],
  "Al azar": ["Random", "Aleat\xF3rio", "Au hasard", "Ausaz", "\u0421\u043B\u0443\u0447\u0430\u0439\u043D\u043E", "\u30E9\u30F3\u30C0\u30E0", "\uBB34\uC791\uC704", "\u968F\u673A", "\u0E2A\u0E38\u0E48\u0E21"],
  "Grosor de la pared del cacho": ["Bell wall thickness", "Espessura da parede do chifre", "\xC9paisseur de la paroi du pavillon", "Adarraren hormaren lodiera", "\u0422\u043E\u043B\u0449\u0438\u043D\u0430 \u0441\u0442\u0435\u043D\u043A\u0438 \u0440\u0430\u0441\u0442\u0440\u0443\u0431\u0430", "\u30D9\u30EB\u306E\u58C1\u306E\u539A\u3055", "\uB098\uD314 \uBCBD \uB450\uAED8", "\u53F7\u89D2\u7BA1\u58C1\u539A\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E2B\u0E19\u0E32\u0E1C\u0E19\u0E31\u0E07\u0E1B\u0E32\u0E01\u0E41\u0E15\u0E23"],
  Grosor: ["Thickness", "Espessura", "\xC9paisseur", "Lodiera", "\u0422\u043E\u043B\u0449\u0438\u043D\u0430", "\u539A\u3055", "\uB450\uAED8", "\u539A\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E2B\u0E19\u0E32"],
  "Resonancia de la pared": ["Wall resonance", "Resson\xE2ncia da parede", "R\xE9sonance de la paroi", "Hormaren erresonantzia", "\u0420\u0435\u0437\u043E\u043D\u0430\u043D\u0441 \u0441\u0442\u0435\u043D\u043A\u0438", "\u58C1\u306E\u5171\u9CF4", "\uBCBD \uACF5\uBA85", "\u7BA1\u58C1\u5171\u9E23", "\u0E40\u0E23\u0E42\u0E0B\u0E41\u0E19\u0E19\u0E0B\u0E4C\u0E02\u0E2D\u0E07\u0E1C\u0E19\u0E31\u0E07"],
  "Res. pared": ["Wall res.", "Res. parede", "R\xE9s. paroi", "Horma erres.", "\u0420\u0435\u0437. \u0441\u0442\u0435\u043D\u043A\u0438", "\u58C1\u306E\u5171\u9CF4", "\uBCBD \uACF5\uBA85", "\u58C1\u5171\u9E23", "\u0E40\u0E23\u0E42\u0E0B\u0E2F \u0E1C\u0E19\u0E31\u0E07"],
  "Se desinfla desde": ["Deflates from", "Murcha a partir de", "Se d\xE9gonfle \xE0 partir de", "Hemendik aurrera puzgabetzen da", "\u0421\u0434\u0443\u0432\u0430\u0435\u0442\u0441\u044F \u043E\u0442", "\u3057\u307C\u307F\u59CB\u3081\u308B\u9577\u3055", "\uBC14\uB78C \uBE60\uC9C0\uB294 \uAE38\uC774", "\u6CC4\u6C14\u8D77\u59CB\u957F\u5EA6", "\u0E22\u0E38\u0E1A\u0E15\u0E31\u0E49\u0E07\u0E41\u0E15\u0E48"],
  "Tubo del bisel": ["Edge-tone tube", "Tubo do bisel", "Tube du biseau", "Ahokoaren hodia", "\u0422\u0440\u0443\u0431\u043A\u0430 \u0441\u0432\u0438\u0441\u0442\u043A\u0430", "\u30A8\u30C3\u30B8\u306E\u30C1\u30E5\u30FC\u30D6", "\uC5D0\uC9C0 \uAD00", "\u8FB9\u68F1\u7BA1", "\u0E17\u0E48\u0E2D\u0E02\u0E2D\u0E07\u0E1B\u0E32\u0E01\u0E40\u0E1B\u0E48\u0E32"],
  "Largo de arriba": ["Upper length", "Comprimento de cima", "Longueur du haut", "Goiko luzera", "\u0414\u043B\u0438\u043D\u0430 \u0432\u0435\u0440\u0445\u043D\u0435\u0439 \u0447\u0430\u0441\u0442\u0438", "\u4E0A\u306E\u9577\u3055", "\uC704\uCABD \uAE38\uC774", "\u4E0A\u6BB5\u957F\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E22\u0E32\u0E27\u0E2A\u0E48\u0E27\u0E19\u0E1A\u0E19"],
  "Largo arriba": ["Upper len.", "Compr. cima", "Long. haut", "Goiko luz.", "\u0414\u043B\u0438\u043D\u0430 \u0432\u0435\u0440\u0445", "\u4E0A\u306E\u9577\u3055", "\uC704 \uAE38\uC774", "\u4E0A\u6BB5\u957F", "\u0E22\u0E32\u0E27\u0E1A\u0E19"],
  "Di\xE1metro de arriba": ["Upper diameter", "Di\xE2metro de cima", "Diam\xE8tre du haut", "Goiko diametroa", "\u0414\u0438\u0430\u043C\u0435\u0442\u0440 \u0432\u0435\u0440\u0445\u043D\u0435\u0439 \u0447\u0430\u0441\u0442\u0438", "\u4E0A\u306E\u76F4\u5F84", "\uC704\uCABD \uC9C0\uB984", "\u4E0A\u6BB5\u76F4\u5F84", "\u0E40\u0E2A\u0E49\u0E19\u0E1C\u0E48\u0E32\u0E19\u0E28\u0E39\u0E19\u0E22\u0E4C\u0E01\u0E25\u0E32\u0E07\u0E2A\u0E48\u0E27\u0E19\u0E1A\u0E19"],
  "Di\xE1m. arriba": ["Upper diam.", "Di\xE2m. cima", "Diam. haut", "Goiko diam.", "\u0414\u0438\u0430\u043C. \u0432\u0435\u0440\u0445", "\u4E0A\u306E\u76F4\u5F84", "\uC704 \uC9C0\uB984", "\u4E0A\u6BB5\u5F84", "\u0E1C\u0E48\u0E32\u0E19\u0E28\u0E01. \u0E1A\u0E19"],
  "Largo de abajo": ["Lower length", "Comprimento de baixo", "Longueur du bas", "Beheko luzera", "\u0414\u043B\u0438\u043D\u0430 \u043D\u0438\u0436\u043D\u0435\u0439 \u0447\u0430\u0441\u0442\u0438", "\u4E0B\u306E\u9577\u3055", "\uC544\uB798\uCABD \uAE38\uC774", "\u4E0B\u6BB5\u957F\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E22\u0E32\u0E27\u0E2A\u0E48\u0E27\u0E19\u0E25\u0E48\u0E32\u0E07"],
  "Largo abajo": ["Lower len.", "Compr. baixo", "Long. bas", "Beheko luz.", "\u0414\u043B\u0438\u043D\u0430 \u043D\u0438\u0437", "\u4E0B\u306E\u9577\u3055", "\uC544\uB798 \uAE38\uC774", "\u4E0B\u6BB5\u957F", "\u0E22\u0E32\u0E27\u0E25\u0E48\u0E32\u0E07"],
  "Di\xE1metro de abajo": ["Lower diameter", "Di\xE2metro de baixo", "Diam\xE8tre du bas", "Beheko diametroa", "\u0414\u0438\u0430\u043C\u0435\u0442\u0440 \u043D\u0438\u0436\u043D\u0435\u0439 \u0447\u0430\u0441\u0442\u0438", "\u4E0B\u306E\u76F4\u5F84", "\uC544\uB798\uCABD \uC9C0\uB984", "\u4E0B\u6BB5\u76F4\u5F84", "\u0E40\u0E2A\u0E49\u0E19\u0E1C\u0E48\u0E32\u0E19\u0E28\u0E39\u0E19\u0E22\u0E4C\u0E01\u0E25\u0E32\u0E07\u0E2A\u0E48\u0E27\u0E19\u0E25\u0E48\u0E32\u0E07"],
  "Di\xE1m. abajo": ["Lower diam.", "Di\xE2m. baixo", "Diam. bas", "Beheko diam.", "\u0414\u0438\u0430\u043C. \u043D\u0438\u0437", "\u4E0B\u306E\u76F4\u5F84", "\uC544\uB798 \uC9C0\uB984", "\u4E0B\u6BB5\u5F84", "\u0E1C\u0E48\u0E32\u0E19\u0E28\u0E01. \u0E25\u0E48\u0E32\u0E07"],
  "Soplo en diagonal": ["Diagonal blowing", "Sopro na diagonal", "Souffle en diagonale", "Zeharka putz egitea", "\u0412\u0434\u0443\u0432\u0430\u043D\u0438\u0435 \u043F\u043E\u0434 \u0443\u0433\u043B\u043E\u043C", "\u659C\u3081\u306E\u5439\u304D\u8FBC\u307F", "\uBE44\uC2A4\uB4EC\uD788 \uBD88\uAE30", "\u659C\u5439", "\u0E40\u0E1B\u0E48\u0E32\u0E40\u0E09\u0E35\u0E22\u0E07"],
  Diagonal: ["Diagonal", "Diagonal", "Diagonale", "Zeharka", "\u041F\u043E\u0434 \u0443\u0433\u043B\u043E\u043C", "\u659C\u3081", "\uBE44\uC2A4\uB4EC\uD788", "\u659C\u5439", "\u0E40\u0E09\u0E35\u0E22\u0E07"],
  "Pifilka de madera": ["Wooden pifilka", "Pifilka de madeira", "Pifilka en bois", "Egurrezko pifilka", "\u0414\u0435\u0440\u0435\u0432\u044F\u043D\u043D\u0430\u044F \u043F\u0438\u0444\u0438\u043B\u044C\u043A\u0430", "\u6728\u88FD\u306E\u30D4\u30D5\u30A3\u30EB\u30AB", "\uB098\uBB34 \uD53C\uD544\uCE74", "\u6728\u5236\u76AE\u83F2\u5C14\u5361", "\u0E1B\u0E34\u0E1F\u0E34\u0E25\u0E01\u0E32\u0E44\u0E21\u0E49"],
  "Temblor del labio": ["Lip tremble", "Tremor do l\xE1bio", "Tremblement des l\xE8vres", "Ezpainaren dardara", "\u0414\u0440\u043E\u0436\u0430\u043D\u0438\u0435 \u0433\u0443\u0431", "\u5507\u306E\u9707\u3048", "\uC785\uC220 \uB5A8\uB9BC", "\u5634\u5507\u98A4\u52A8", "\u0E23\u0E34\u0E21\u0E1D\u0E35\u0E1B\u0E32\u0E01\u0E2A\u0E31\u0E48\u0E19"],
  Temblor: ["Tremble", "Tremor", "Tremblement", "Dardara", "\u0414\u0440\u043E\u0436\u0430\u043D\u0438\u0435", "\u9707\u3048", "\uB5A8\uB9BC", "\u98A4\u52A8", "\u0E2A\u0E31\u0E48\u0E19"],
  "Cacho blando": ["Soft horn", "Chifre macio", "Pavillon souple", "Adar biguna", "\u041C\u044F\u0433\u043A\u0438\u0439 \u0440\u0430\u0441\u0442\u0440\u0443\u0431", "\u67D4\u3089\u304B\u3044\u89D2", "\uBD80\uB4DC\uB7EC\uC6B4 \uBFD4", "\u8F6F\u5587\u53ED\u53E3", "\u0E1B\u0E32\u0E01\u0E41\u0E15\u0E23\u0E19\u0E38\u0E48\u0E21"],
  Blando: ["Soft", "Macio", "Souple", "Biguna", "\u041C\u044F\u0433\u043A\u043E\u0441\u0442\u044C", "\u67D4\u3089\u304B\u3055", "\uBD80\uB4DC\uB7EC\uC6C0", "\u8F6F", "\u0E19\u0E38\u0E48\u0E21"],
  Labio: ["Lip", "L\xE1bio", "L\xE8vre", "Ezpaina", "\u0413\u0443\u0431\u0430", "\u5507", "\uC785\uC220", "\u5507", "\u0E23\u0E34\u0E21\u0E1D\u0E35\u0E1B\u0E32\u0E01"],
  "Con flujo de aire": ["With airflow", "Com fluxo de ar", "Avec flux d\u2019air", "Aire-fluxuarekin", "\u0421 \u043F\u043E\u0442\u043E\u043A\u043E\u043C \u0432\u043E\u0437\u0434\u0443\u0445\u0430", "\u6C17\u6D41\u3042\u308A", "\uACF5\uAE30 \uD750\uB984", "\u5E26\u6C14\u6D41", "\u0E21\u0E35\u0E01\u0E32\u0E23\u0E44\u0E2B\u0E25\u0E02\u0E2D\u0E07\u0E25\u0E21"],
  Boquilla: ["Mouthpiece", "Bocal", "Embouchure", "Ahokoa", "\u041C\u0443\u043D\u0434\u0448\u0442\u0443\u043A", "\u30DE\u30A6\u30B9\u30D4\u30FC\u30B9", "\uB9C8\uC6B0\uC2A4\uD53C\uC2A4", "\u53F7\u5634", "\u0E1B\u0E32\u0E01\u0E40\u0E1B\u0E48\u0E32"],
  "Sin boquilla": ["No mouthpiece", "Sem bocal", "Sans embouchure", "Ahokorik gabe", "\u0411\u0435\u0437 \u043C\u0443\u043D\u0434\u0448\u0442\u0443\u043A\u0430", "\u30DE\u30A6\u30B9\u30D4\u30FC\u30B9\u306A\u3057", "\uB9C8\uC6B0\uC2A4\uD53C\uC2A4 \uC5C6\uC74C", "\u65E0\u53F7\u5634", "\u0E44\u0E21\u0E48\u0E21\u0E35\u0E1B\u0E32\u0E01\u0E40\u0E1B\u0E48\u0E32"],
  "Con boquilla": ["With mouthpiece", "Com bocal", "Avec embouchure", "Ahokoarekin", "\u0421 \u043C\u0443\u043D\u0434\u0448\u0442\u0443\u043A\u043E\u043C", "\u30DE\u30A6\u30B9\u30D4\u30FC\u30B9\u3042\u308A", "\uB9C8\uC6B0\uC2A4\uD53C\uC2A4 \uC788\uC74C", "\u6709\u53F7\u5634", "\u0E21\u0E35\u0E1B\u0E32\u0E01\u0E40\u0E1B\u0E48\u0E32"],
  "Copa de la boquilla": ["Mouthpiece cup", "Copo do bocal", "Cuvette de l\u2019embouchure", "Ahokoaren kopa", "\u0427\u0430\u0448\u043A\u0430 \u043C\u0443\u043D\u0434\u0448\u0442\u0443\u043A\u0430", "\u30DE\u30A6\u30B9\u30D4\u30FC\u30B9\u306E\u30AB\u30C3\u30D7", "\uB9C8\uC6B0\uC2A4\uD53C\uC2A4 \uCEF5", "\u53F7\u5634\u676F", "\u0E16\u0E49\u0E27\u0E22\u0E1B\u0E32\u0E01\u0E40\u0E1B\u0E48\u0E32"],
  Copa: ["Cup", "Copo", "Cuvette", "Kopa", "\u0427\u0430\u0448\u043A\u0430", "\u30AB\u30C3\u30D7", "\uCEF5", "\u676F", "\u0E16\u0E49\u0E27\u0E22"],
  "Garganta de la boquilla": ["Mouthpiece throat", "Garganta do bocal", "Grain de l\u2019embouchure", "Ahokoaren eztarria", "\u0413\u043E\u0440\u043B\u043E \u043C\u0443\u043D\u0434\u0448\u0442\u0443\u043A\u0430", "\u30DE\u30A6\u30B9\u30D4\u30FC\u30B9\u306E\u30B9\u30ED\u30FC\u30C8", "\uB9C8\uC6B0\uC2A4\uD53C\uC2A4 \uC2A4\uB85C\uD2B8", "\u53F7\u5634\u5589\u90E8", "\u0E04\u0E2D\u0E1B\u0E32\u0E01\u0E40\u0E1B\u0E48\u0E32"],
  Garganta: ["Throat", "Garganta", "Grain", "Eztarria", "\u0413\u043E\u0440\u043B\u043E", "\u30B9\u30ED\u30FC\u30C8", "\uC2A4\uB85C\uD2B8", "\u5589\u90E8", "\u0E04\u0E2D"],
  Bramido: ["Blare", "Bramido", "Cuivr\xE9", "Orroa", "\u0420\u0451\u0432", "\u30D6\u30EC\u30A2", "\uD3EC\uD6A8", "\u5486\u54EE", "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E04\u0E33\u0E23\u0E32\u0E21"],
  Ligado: ["Legato", "Ligado", "Legato", "Lotua", "\u041B\u0435\u0433\u0430\u0442\u043E", "\u30EC\u30AC\u30FC\u30C8", "\uB808\uAC00\uD1A0", "\u8FDE\u594F", "\u0E40\u0E25\u0E01\u0E32\u0E42\u0E15"],
  No: ["No", "N\xE3o", "Non", "Ez", "\u041D\u0435\u0442", "\u3044\u3044\u3048", "\uC544\uB2C8\uC694", "\u5426", "\u0E44\u0E21\u0E48"],
  S\u00ED: ["Yes", "Sim", "Oui", "Bai", "\u0414\u0430", "\u306F\u3044", "\uC608", "\u662F", "\u0E43\u0E0A\u0E48"],
  "Tiempo del ligado": ["Legato time", "Tempo do ligado", "Temps du legato", "Lotuaren denbora", "\u0412\u0440\u0435\u043C\u044F \u043B\u0435\u0433\u0430\u0442\u043E", "\u30EC\u30AC\u30FC\u30C8\u306E\u30BF\u30A4\u30E0", "\uB808\uAC00\uD1A0 \uD0C0\uC784", "\u8FDE\u594F\u65F6\u95F4", "\u0E40\u0E27\u0E25\u0E32\u0E40\u0E25\u0E01\u0E32\u0E42\u0E15"],
  Paso: ["Glide", "Passagem", "Passage", "Pasabidea", "\u041F\u0435\u0440\u0435\u0445\u043E\u0434", "\u79FB\u884C", "\uC804\uD658", "\u8FC7\u6E21", "\u0E01\u0E32\u0E23\u0E40\u0E1B\u0E25\u0E35\u0E48\u0E22\u0E19"],
  "Golpe de lengua": ["Tonguing", "Golpe de l\xEDngua", "Coup de langue", "Mihi-kolpea", "\u0410\u0442\u0430\u043A\u0430 \u044F\u0437\u044B\u043A\u043E\u043C", "\u30BF\u30F3\u30AE\u30F3\u30B0", "\uD145\uC789", "\u5410\u97F3", "\u0E01\u0E32\u0E23\u0E15\u0E31\u0E14\u0E25\u0E34\u0E49\u0E19"],
  Lengua: ["Tongue", "L\xEDngua", "Langue", "Mihia", "\u042F\u0437\u044B\u043A", "\u30BF\u30F3\u30AE\u30F3\u30B0", "\uD145\uC789", "\u5410\u97F3", "\u0E25\u0E34\u0E49\u0E19"],
  Respiraci\u00F3n: ["Breathing", "Respira\xE7\xE3o", "Respiration", "Arnasketa", "\u0414\u044B\u0445\u0430\u043D\u0438\u0435", "\u547C\u5438", "\uD638\uD761", "\u547C\u5438", "\u0E01\u0E32\u0E23\u0E2B\u0E32\u0E22\u0E43\u0E08"],
  "Variaci\xF3n entre notas": ["Note-to-note variation", "Varia\xE7\xE3o entre notas", "Variation entre les notes", "Noten arteko aldakuntza", "\u0420\u0430\u0437\u0431\u0440\u043E\u0441 \u043C\u0435\u0436\u0434\u0443 \u043D\u043E\u0442\u0430\u043C\u0438", "\u30CE\u30FC\u30C8\u3054\u3068\u306E\u3070\u3089\u3064\u304D", "\uC74C \uC0AC\uC774 \uBCC0\uD654", "\u97F3\u7B26\u95F4\u53D8\u5316", "\u0E04\u0E27\u0E32\u0E21\u0E15\u0E48\u0E32\u0E07\u0E23\u0E30\u0E2B\u0E27\u0E48\u0E32\u0E07\u0E42\u0E19\u0E49\u0E15"],
  Variaci\u00F3n: ["Variation", "Varia\xE7\xE3o", "Variation", "Aldakuntza", "\u0420\u0430\u0437\u0431\u0440\u043E\u0441", "\u3070\u3089\u3064\u304D", "\uBCC0\uD654", "\u53D8\u5316", "\u0E04\u0E27\u0E32\u0E21\u0E15\u0E48\u0E32\u0E07"],
  "Resonancia de la boca": ["Mouth resonance", "Resson\xE2ncia da boca", "R\xE9sonance de la bouche", "Ahoaren erresonantzia", "\u0420\u0435\u0437\u043E\u043D\u0430\u043D\u0441 \u0440\u0442\u0430", "\u53E3\u306E\u5171\u9CF4", "\uC785 \uACF5\uBA85", "\u53E3\u8154\u5171\u9E23", "\u0E01\u0E32\u0E23\u0E2A\u0E31\u0E48\u0E19\u0E1E\u0E49\u0E2D\u0E07\u0E02\u0E2D\u0E07\u0E1B\u0E32\u0E01"],
  Boca: ["Mouth", "Boca", "Bouche", "Ahoa", "\u0420\u043E\u0442", "\u53E3", "\uC785", "\u53E3\u8154", "\u0E1B\u0E32\u0E01"],
  "Primera resonancia de la boca": ["First mouth resonance", "Primeira resson\xE2ncia da boca", "Premi\xE8re r\xE9sonance de la bouche", "Ahoaren lehen erresonantzia", "\u041F\u0435\u0440\u0432\u044B\u0439 \u0440\u0435\u0437\u043E\u043D\u0430\u043D\u0441 \u0440\u0442\u0430", "\u53E3\u306E\u7B2C1\u5171\u9CF4", "\uC785 \uC81C1 \uACF5\uBA85", "\u53E3\u8154\u7B2C\u4E00\u5171\u9E23", "\u0E01\u0E32\u0E23\u0E2A\u0E31\u0E48\u0E19\u0E1E\u0E49\u0E2D\u0E07\u0E41\u0E23\u0E01\u0E02\u0E2D\u0E07\u0E1B\u0E32\u0E01"],
  "Boca 1": ["Mouth 1", "Boca 1", "Bouche 1", "Ahoa 1", "\u0420\u043E\u0442 1", "\u53E3 1", "\uC785 1", "\u53E3\u8154 1", "\u0E1B\u0E32\u0E01 1"],
  "Segunda resonancia de la boca": ["Second mouth resonance", "Segunda resson\xE2ncia da boca", "Deuxi\xE8me r\xE9sonance de la bouche", "Ahoaren bigarren erresonantzia", "\u0412\u0442\u043E\u0440\u043E\u0439 \u0440\u0435\u0437\u043E\u043D\u0430\u043D\u0441 \u0440\u0442\u0430", "\u53E3\u306E\u7B2C2\u5171\u9CF4", "\uC785 \uC81C2 \uACF5\uBA85", "\u53E3\u8154\u7B2C\u4E8C\u5171\u9E23", "\u0E01\u0E32\u0E23\u0E2A\u0E31\u0E48\u0E19\u0E1E\u0E49\u0E2D\u0E07\u0E17\u0E35\u0E48\u0E2A\u0E2D\u0E07\u0E02\u0E2D\u0E07\u0E1B\u0E32\u0E01"],
  "Boca 2": ["Mouth 2", "Boca 2", "Bouche 2", "Ahoa 2", "\u0420\u043E\u0442 2", "\u53E3 2", "\uC785 2", "\u53E3\u8154 2", "\u0E1B\u0E32\u0E01 2"],
  Aire: ["Air", "Ar", "Air", "Airea", "\u0412\u043E\u0437\u0434\u0443\u0445", "\u30A8\u30A2", "\uACF5\uAE30", "\u6C14", "\u0E25\u0E21"],
  Embocadura: ["Embouchure", "Embocadura", "Embouchure", "Ahokoa", "\u0410\u043C\u0431\u0443\u0448\u044E\u0440", "\u30A2\u30F3\u30D6\u30B7\u30E5\u30A2", "\uC559\uBD80\uC288\uB974", "\u53E3\u578B", "\u0E01\u0E32\u0E23\u0E27\u0E32\u0E07\u0E1B\u0E32\u0E01"],
  "Ruido de aliento": ["Breath noise", "Ru\xEDdo de sopro", "Bruit de souffle", "Arnasaren zarata", "\u0428\u0443\u043C \u0434\u044B\u0445\u0430\u043D\u0438\u044F", "\u30D6\u30EC\u30B9\u30FB\u30CE\u30A4\u30BA", "\uBE0C\uB808\uC2A4 \uB178\uC774\uC988", "\u6C14\u606F\u566A\u58F0", "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E25\u0E21\u0E2B\u0E32\u0E22\u0E43\u0E08"],
  "Subida con el aire": ["Pitch rise with air", "Subida com o ar", "Mont\xE9e avec l\u2019air", "Igoera airearekin", "\u041F\u043E\u0434\u044A\u0451\u043C \u0441 \u0432\u043E\u0437\u0434\u0443\u0445\u043E\u043C", "\u30A8\u30A2\u306B\u3088\u308B\u30D4\u30C3\u30C1\u4E0A\u6607", "\uACF5\uAE30\uC5D0 \uB530\uB978 \uC74C \uC62C\uB9BC", "\u968F\u6C14\u606F\u5347\u9AD8", "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E2A\u0E39\u0E07\u0E02\u0E36\u0E49\u0E19\u0E15\u0E32\u0E21\u0E25\u0E21"],
  Salto: ["Overblow", "Salto", "Saut", "Jauzia", "\u041F\u0435\u0440\u0435\u0434\u0443\u0432\u0430\u043D\u0438\u0435", "\u30AA\u30FC\u30D0\u30FC\u30D6\u30ED\u30FC", "\uC624\uBC84\uBE14\uB85C", "\u8D85\u5439", "\u0E01\u0E32\u0E23\u0E40\u0E1B\u0E48\u0E32\u0E02\u0E49\u0E32\u0E21"],
  Aspereza: ["Roughness", "Aspereza", "Rugosit\xE9", "Zakartasuna", "\u0428\u0435\u0440\u043E\u0445\u043E\u0432\u0430\u0442\u043E\u0441\u0442\u044C", "\u30E9\u30D5\u30CD\u30B9", "\uAC70\uCE60\uAE30", "\u7C97\u7CD9\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E2B\u0E22\u0E32\u0E1A"],
  "Gru\xF1ido": ["Growl", "Rosnado", "Grognement", "Marmarra", "\u0420\u044B\u0447\u0430\u043D\u0438\u0435", "\u30B0\u30ED\u30A6\u30EB", "\uADF8\uB85C\uC6B8", "\u5486\u54EE\u97F3", "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E04\u0E33\u0E23\u0E32\u0E21"],
  Grito: ["Scream", "Grito", "Cri", "Oihua", "\u041A\u0440\u0438\u043A", "\u30B9\u30AF\u30EA\u30FC\u30E0", "\uC2A4\uD06C\uB9BC", "\u5C16\u53EB", "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E01\u0E23\u0E35\u0E14"],
  "Doble fondo": ["Double bore", "Fundo duplo", "Double fond", "Hondo bikoitza", "\u0414\u0432\u043E\u0439\u043D\u043E\u0435 \u0434\u043D\u043E", "\u4E8C\u91CD\u306E\u5E95", "\uC774\uC911 \uBC14\uB2E5", "\u53CC\u5E95", "\u0E01\u0E49\u0E19\u0E04\u0E39\u0E48"],
  "Entrada del fondo": ["Second bore entry", "Entrada do fundo", "Entr\xE9e du fond", "Hondoaren sarrera", "\u0412\u0441\u0442\u0443\u043F\u043B\u0435\u043D\u0438\u0435 \u0432\u0442\u043E\u0440\u043E\u0433\u043E \u0434\u043D\u0430", "\u4E8C\u3064\u76EE\u306E\u5E95\u306E\u5165\u308A", "\uB450 \uBC88\uC9F8 \uBC14\uB2E5 \uC9C4\uC785", "\u7B2C\u4E8C\u5E95\u7684\u8FDB\u5165", "\u0E08\u0E38\u0E14\u0E40\u0E02\u0E49\u0E32\u0E02\u0E2D\u0E07\u0E01\u0E49\u0E19\u0E17\u0E35\u0E48\u0E2A\u0E2D\u0E07"],
  "Fuente del aire": ["Air source", "Fonte do ar", "Source de l\u2019air", "Airearen iturria", "\u0418\u0441\u0442\u043E\u0447\u043D\u0438\u043A \u0432\u043E\u0437\u0434\u0443\u0445\u0430", "\u30A8\u30A2\u306E\u30BD\u30FC\u30B9", "\uACF5\uAE30 \uC18C\uC2A4", "\u6C14\u606F\u6765\u6E90", "\u0E41\u0E2B\u0E25\u0E48\u0E07\u0E25\u0E21"],
  "\xCDndice del realce": ["Enhancer index", "\xCDndice do realce", "Indice du rehausseur", "Indartzailearen indizea", "\u0418\u043D\u0434\u0435\u043A\u0441 \u0443\u0441\u0438\u043B\u0438\u0442\u0435\u043B\u044F", "\u30A8\u30F3\u30CF\u30F3\u30B5\u30FC\u306E\u30A4\u30F3\u30C7\u30C3\u30AF\u30B9", "\uC778\uD578\uC11C \uC778\uB371\uC2A4", "\u589E\u5F3A\u6307\u6570", "\u0E14\u0E31\u0E0A\u0E19\u0E35\u0E02\u0E2D\u0E07\u0E15\u0E31\u0E27\u0E40\u0E2A\u0E23\u0E34\u0E21"],
  "Raz\xF3n del realce": ["Enhancer ratio", "Raz\xE3o do realce", "Rapport du rehausseur", "Indartzailearen arrazoia", "\u0421\u043E\u043E\u0442\u043D\u043E\u0448\u0435\u043D\u0438\u0435 \u0443\u0441\u0438\u043B\u0438\u0442\u0435\u043B\u044F", "\u30A8\u30F3\u30CF\u30F3\u30B5\u30FC\u306E\u30EC\u30B7\u30AA", "\uC778\uD578\uC11C \uBE44\uC728", "\u589E\u5F3A\u6BD4\u7387", "\u0E2D\u0E31\u0E15\u0E23\u0E32\u0E2A\u0E48\u0E27\u0E19\u0E02\u0E2D\u0E07\u0E15\u0E31\u0E27\u0E40\u0E2A\u0E23\u0E34\u0E21"],
  "Realimentaci\xF3n del resonador": ["Resonator feedback", "Realimenta\xE7\xE3o do ressonador", "R\xE9injection du r\xE9sonateur", "Erresonadorearen atzeraelikadura", "\u041E\u0431\u0440\u0430\u0442\u043D\u0430\u044F \u0441\u0432\u044F\u0437\u044C \u0440\u0435\u0437\u043E\u043D\u0430\u0442\u043E\u0440\u0430", "\u30EC\u30BE\u30CD\u30FC\u30BF\u30FC\u306E\u30D5\u30A3\u30FC\u30C9\u30D0\u30C3\u30AF", "\uB808\uC870\uB124\uC774\uD130 \uD53C\uB4DC\uBC31", "\u5171\u9E23\u5668\u53CD\u9988", "\u0E1F\u0E35\u0E14\u0E41\u0E1A\u0E47\u0E01\u0E02\u0E2D\u0E07\u0E15\u0E31\u0E27\u0E2A\u0E31\u0E48\u0E19\u0E1E\u0E49\u0E2D\u0E07"],
  "Raz\xF3n del resonador": ["Resonator ratio", "Raz\xE3o do ressonador", "Rapport du r\xE9sonateur", "Erresonadorearen arrazoia", "\u0421\u043E\u043E\u0442\u043D\u043E\u0448\u0435\u043D\u0438\u0435 \u0440\u0435\u0437\u043E\u043D\u0430\u0442\u043E\u0440\u0430", "\u30EC\u30BE\u30CD\u30FC\u30BF\u30FC\u306E\u30EC\u30B7\u30AA", "\uB808\uC870\uB124\uC774\uD130 \uBE44\uC728", "\u5171\u9E23\u5668\u6BD4\u7387", "\u0E2D\u0E31\u0E15\u0E23\u0E32\u0E2A\u0E48\u0E27\u0E19\u0E02\u0E2D\u0E07\u0E15\u0E31\u0E27\u0E2A\u0E31\u0E48\u0E19\u0E1E\u0E49\u0E2D\u0E07"],
  "Tama\xF1o del cuerpo": ["Body size", "Tamanho do corpo", "Taille du corps", "Gorputzaren tamaina", "\u0420\u0430\u0437\u043C\u0435\u0440 \u043A\u043E\u0440\u043F\u0443\u0441\u0430", "\u30DC\u30C7\u30A3\u306E\u30B5\u30A4\u30BA", "\uBC14\uB514 \uD06C\uAE30", "\u7434\u4F53\u5927\u5C0F", "\u0E02\u0E19\u0E32\u0E14\u0E1A\u0E2D\u0E14\u0E35\u0E49"],
  "Tipo de cuerpo": ["Body type", "Tipo de corpo", "Type de corps", "Gorputz mota", "\u0422\u0438\u043F \u043A\u043E\u0440\u043F\u0443\u0441\u0430", "\u30DC\u30C7\u30A3\u306E\u30BF\u30A4\u30D7", "\uBC14\uB514 \uD0C0\uC785", "\u7434\u4F53\u7C7B\u578B", "\u0E0A\u0E19\u0E34\u0E14\u0E1A\u0E2D\u0E14\u0E35\u0E49"],
  Extremo: ["End", "Extremidade", "Extr\xE9mit\xE9", "Muturra", "\u041A\u043E\u043D\u0435\u0446", "\u7D42\u7AEF", "\uB05D", "\u7AEF", "\u0E1B\u0E25\u0E32\u0E22"],
  Largo: ["Length", "Comprimento", "Longueur", "Luzera", "\u0414\u043B\u0438\u043D\u0430", "\u9577\u3055", "\uAE38\uC774", "\u957F\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E22\u0E32\u0E27"],
  Aliento: ["Breath", "F\xF4lego", "Souffle", "Arnasa", "\u0414\u044B\u0445\u0430\u043D\u0438\u0435", "\u30D6\u30EC\u30B9", "\uC228", "\u6C14\u606F", "\u0E25\u0E21\u0E2B\u0E32\u0E22\u0E43\u0E08"],
  Subida: ["Rise", "Subida", "Mont\xE9e", "Igoera", "\u041F\u043E\u0434\u044A\u0451\u043C", "\u4E0A\u6607", "\uC0C1\uC2B9", "\u5347\u9AD8", "\u0E01\u0E32\u0E23\u0E02\u0E36\u0E49\u0E19"],
  "Aire desde": ["Air from", "Ar desde", "Air depuis", "Airea nondik", "\u0412\u043E\u0437\u0434\u0443\u0445 \u043E\u0442", "\u30A8\u30A2\u306E\u5165\u529B", "\uACF5\uAE30 \uC785\uB825", "\u6C14\u606F\u6765\u81EA", "\u0E25\u0E21\u0E08\u0E32\u0E01"],
  Realce: ["Enhance", "Realce", "Rehausse", "Indartzea", "\u0423\u0441\u0438\u043B\u0435\u043D\u0438\u0435", "\u30A8\u30F3\u30CF\u30F3\u30B9", "\uAC15\uC870", "\u589E\u5F3A", "\u0E01\u0E32\u0E23\u0E40\u0E2A\u0E23\u0E34\u0E21"],
  "\xCDndice": ["Index", "\xCDndice", "Indice", "Indizea", "\u0418\u043D\u0434\u0435\u043A\u0441", "\u30A4\u30F3\u30C7\u30C3\u30AF\u30B9", "\uC778\uB371\uC2A4", "\u6307\u6570", "\u0E14\u0E31\u0E0A\u0E19\u0E35"],
  "Tama\xF1o": ["Size", "Tamanho", "Taille", "Tamaina", "\u0420\u0430\u0437\u043C\u0435\u0440", "\u30B5\u30A4\u30BA", "\uD06C\uAE30", "\u5927\u5C0F", "\u0E02\u0E19\u0E32\u0E14"],
  Abierto: ["Open", "Aberto", "Ouvert", "Irekia", "\u041E\u0442\u043A\u0440\u044B\u0442\u044B\u0439", "\u958B\u7BA1", "\uC5F4\uB9BC", "\u5F00\u53E3", "\u0E40\u0E1B\u0E34\u0E14"],
  Cerrado: ["Closed", "Fechado", "Ferm\xE9", "Itxia", "\u0417\u0430\u043A\u0440\u044B\u0442\u044B\u0439", "\u9589\u7BA1", "\uB2EB\uD798", "\u95ED\u53E3", "\u0E1B\u0E34\u0E14"],
  Recto: ["Straight", "Reto", "Droit", "Zuzena", "\u041F\u0440\u044F\u043C\u043E\u0439", "\u30B9\u30C8\u30EC\u30FC\u30C8", "\uC9C1\uAD00", "\u76F4\u7BA1", "\u0E15\u0E23\u0E07"],
  "C\xF3nico": ["Conical", "C\xF4nico", "Conique", "Konikoa", "\u041A\u043E\u043D\u0438\u0447\u0435\u0441\u043A\u0438\u0439", "\u5186\u9310", "\uC6D0\uBFD4\uD615", "\u9525\u5F62", "\u0E17\u0E23\u0E07\u0E01\u0E23\u0E27\u0E22"],
  "Sigue la nota": ["Follows the note", "Segue a nota", "Suit la note", "Notari jarraitzen dio", "\u0421\u043B\u0435\u0434\u0443\u0435\u0442 \u0437\u0430 \u043D\u043E\u0442\u043E\u0439", "\u30CE\u30FC\u30C8\u306B\u8FFD\u5F93", "\uB178\uD2B8\uB97C \uB530\uB984", "\u8DDF\u968F\u97F3\u7B26", "\u0E15\u0E32\u0E21\u0E42\u0E19\u0E49\u0E15"],
  Fijo: ["Fixed", "Fixo", "Fixe", "Finkoa", "\u0424\u0438\u043A\u0441\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u044B\u0439", "\u56FA\u5B9A", "\uACE0\uC815", "\u56FA\u5B9A", "\u0E04\u0E07\u0E17\u0E35\u0E48"],
  Bisel: ["Edge (flute)", "Bisel", "Biseau", "Ertza", "\u041B\u0430\u0431\u0438\u0443\u043C", "\u30A8\u30C3\u30B8(\u30D5\u30EB\u30FC\u30C8)", "\uC5E3\uC9C0(\uD50C\uB8E8\uD2B8)", "\u8FB9\u68F1(\u7B1B)", "\u0E02\u0E2D\u0E1A\u0E40\u0E1B\u0E48\u0E32 (\u0E02\u0E25\u0E38\u0E48\u0E22)"],
  Labios: ["Lips (brass)", "L\xE1bios", "L\xE8vres", "Ezpainak", "\u0413\u0443\u0431\u044B", "\u30EA\u30C3\u30D7(\u91D1\u7BA1)", "\uC785\uC220(\uAE08\uAD00)", "\u5507(\u94DC\u7BA1)", "\u0E23\u0E34\u0E21\u0E1D\u0E35\u0E1B\u0E32\u0E01 (\u0E17\u0E2D\u0E07\u0E40\u0E2B\u0E25\u0E37\u0E2D\u0E07)"],
  "Ca\xF1a": ["Reed", "Palheta", "Anche", "Lingeta", "\u0422\u0440\u043E\u0441\u0442\u044C", "\u30EA\u30FC\u30C9", "\uB9AC\uB4DC", "\u7C27\u7247", "\u0E25\u0E34\u0E49\u0E19"],
  Rueda: ["Mod wheel", "Roda", "Molette", "Gurpila", "\u041A\u043E\u043B\u0435\u0441\u043E", "\u30E2\u30B8\u30E5\u30EC\u30FC\u30B7\u30E7\u30F3\u30FB\u30DB\u30A4\u30FC\u30EB", "\uBAA8\uB4C8\uB808\uC774\uC158 \uD720", "\u8C03\u5236\u8F6E", "\u0E25\u0E49\u0E2D\u0E21\u0E2D\u0E14\u0E39\u0E40\u0E25\u0E0A\u0E31\u0E19"],
  "Expresi\xF3n": ["Expression", "Express\xE3o", "Expression", "Adierazpena", "\u042D\u043A\u0441\u043F\u0440\u0435\u0441\u0441\u0438\u044F", "\u30A8\u30AF\u30B9\u30D7\u30EC\u30C3\u30B7\u30E7\u30F3", "\uC775\uC2A4\uD504\uB808\uC158", "\u8868\u60C5", "\u0E40\u0E2D\u0E47\u0E01\u0E0B\u0E4C\u0E40\u0E1E\u0E23\u0E2A\u0E0A\u0E31\u0E19"],
  Aftertouch: ["Aftertouch", "Aftertouch", "Aftertouch", "Aftertouch", "\u041F\u043E\u0441\u043B\u0435\u043A\u0430\u0441\u0430\u043D\u0438\u0435", "\u30A2\u30D5\u30BF\u30FC\u30BF\u30C3\u30C1", "\uC560\uD504\uD130\uD130\uCE58", "\u89E6\u540E", "\u0E2D\u0E32\u0E1F\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E17\u0E31\u0E0A"],
  Madera: ["Wood", "Madeira", "Bois", "Egurra", "\u0414\u0435\u0440\u0435\u0432\u043E", "\u6728", "\uB098\uBB34", "\u6728", "\u0E44\u0E21\u0E49"],
  Caja: ["Box", "Caixa", "Caisse", "Kutxa", "\u042F\u0449\u0438\u043A", "\u30DC\u30C3\u30AF\u30B9", "\uC0C1\uC790", "\u7BB1", "\u0E01\u0E25\u0E48\u0E2D\u0E07"],
  Tajadas: ["Slices", "Fatias", "Tranches", "Xerrak", "\u041D\u0430\u0440\u0435\u0437\u043A\u0430", "\u30B9\u30E9\u30A4\u30B9", "\uC2AC\uB77C\uC774\uC2A4", "\u5207\u7247", "\u0E2A\u0E44\u0E25\u0E0B\u0E4C"],
  "Nueva zona de tajadas": ["New slice zone", "Nova zona de fatias", "Nouvelle zone de tranches", "Xerra-eremu berria", "\u041D\u043E\u0432\u0430\u044F \u0437\u043E\u043D\u0430 \u043D\u0430\u0440\u0435\u0437\u043A\u0438", "\u65B0\u3057\u3044\u30B9\u30E9\u30A4\u30B9\u30BE\u30FC\u30F3", "\uC0C8 \uC2AC\uB77C\uC774\uC2A4 \uC874", "\u65B0\u5EFA\u5207\u7247\u533A\u57DF", "\u0E42\u0E0B\u0E19\u0E2A\u0E44\u0E25\u0E0B\u0E4C\u0E43\u0E2B\u0E21\u0E48"],
  Detectar: ["Detect", "Detectar", "D\xE9tecter", "Detektatu", "\u041D\u0430\u0439\u0442\u0438", "\u691C\u51FA", "\uAC10\uC9C0", "\u68C0\u6D4B", "\u0E15\u0E23\u0E27\u0E08\u0E2B\u0E32"],
  "Detectar los golpes": ["Detect the hits", "Detectar os golpes", "D\xE9tecter les attaques", "Detektatu kolpeak", "\u041D\u0430\u0439\u0442\u0438 \u0443\u0434\u0430\u0440\u044B", "\u30A2\u30BF\u30C3\u30AF\u3092\u691C\u51FA", "\uD0C0\uACA9 \uAC10\uC9C0", "\u68C0\u6D4B\u6572\u51FB", "\u0E15\u0E23\u0E27\u0E08\u0E2B\u0E32\u0E08\u0E31\u0E07\u0E2B\u0E27\u0E30\u0E01\u0E23\u0E30\u0E17\u0E1A"],
  Partes: ["Parts", "Partes", "Parties", "Zatiak", "\u0427\u0430\u0441\u0442\u0438", "\u5206\u5272\u6570", "\uBD84\uD560 \uC218", "\u4EFD\u6570", "\u0E08\u0E33\u0E19\u0E27\u0E19\u0E2A\u0E48\u0E27\u0E19"],
  "Partes iguales": ["Equal parts", "Partes iguais", "Parts \xE9gales", "Zati berdinak", "\u0420\u0430\u0432\u043D\u044B\u0435 \u0447\u0430\u0441\u0442\u0438", "\u5747\u7B49\u306B\u5206\u5272", "\uADE0\uB4F1 \uBD84\uD560", "\u7B49\u5206", "\u0E41\u0E1A\u0E48\u0E07\u0E40\u0E17\u0E48\u0E32 \u0E46 \u0E01\u0E31\u0E19"],
  "Clic: o\xEDr la tajada \xB7 doble clic: agregar o quitar un corte": ["Click: hear the slice \xB7 double-click: add or remove a cut", "Clique: ouvir a fatia \xB7 duplo clique: adicionar ou tirar um corte", "Clic : \xE9couter la tranche \xB7 double clic : ajouter ou retirer une coupe", "Klik: entzun xerra \xB7 klik bikoitza: gehitu edo kendu ebaki bat", "\u0429\u0435\u043B\u0447\u043E\u043A: \u043F\u0440\u043E\u0441\u043B\u0443\u0448\u0430\u0442\u044C \u0444\u0440\u0430\u0433\u043C\u0435\u043D\u0442 \xB7 \u0434\u0432\u043E\u0439\u043D\u043E\u0439 \u0449\u0435\u043B\u0447\u043E\u043A: \u0434\u043E\u0431\u0430\u0432\u0438\u0442\u044C \u0438\u043B\u0438 \u0443\u0431\u0440\u0430\u0442\u044C \u0440\u0430\u0437\u0440\u0435\u0437", "\u30AF\u30EA\u30C3\u30AF: \u30B9\u30E9\u30A4\u30B9\u3092\u8A66\u8074 \xB7 \u30C0\u30D6\u30EB\u30AF\u30EA\u30C3\u30AF: \u30AB\u30C3\u30C8\u3092\u8FFD\u52A0\u30FB\u524A\u9664", "\uD074\uB9AD: \uC2AC\uB77C\uC774\uC2A4 \uB4E3\uAE30 \xB7 \uB354\uBE14 \uD074\uB9AD: \uC790\uB974\uAE30 \uCD94\uAC00 \uB610\uB294 \uC81C\uAC70", "\u5355\u51FB\uFF1A\u8BD5\u542C\u5207\u7247 \xB7 \u53CC\u51FB\uFF1A\u6DFB\u52A0\u6216\u5220\u9664\u5207\u70B9", "\u0E04\u0E25\u0E34\u0E01: \u0E1F\u0E31\u0E07\u0E2A\u0E44\u0E25\u0E0B\u0E4C \xB7 \u0E14\u0E31\u0E1A\u0E40\u0E1A\u0E34\u0E25\u0E04\u0E25\u0E34\u0E01: \u0E40\u0E1E\u0E34\u0E48\u0E21\u0E2B\u0E23\u0E37\u0E2D\u0E25\u0E1A\u0E08\u0E38\u0E14\u0E15\u0E31\u0E14"],
  "Borrar zona": ["Delete zone", "Apagar zona", "Supprimer la zone", "Ezabatu eremua", "\u0423\u0434\u0430\u043B\u0438\u0442\u044C \u0437\u043E\u043D\u0443", "\u30BE\u30FC\u30F3\u3092\u524A\u9664", "\uC874 \uC0AD\uC81C", "\u5220\u9664\u533A\u57DF", "\u0E25\u0E1A\u0E42\u0E0B\u0E19"],
  Zona: ["Zone", "Zona", "Zone", "Eremua", "\u0417\u043E\u043D\u0430", "\u30BE\u30FC\u30F3", "\uC874", "\u533A\u57DF", "\u0E42\u0E0B\u0E19"],
  Zonas: ["Zones", "Zonas", "Zones", "Eremuak", "\u0417\u043E\u043D\u044B", "\u30BE\u30FC\u30F3", "\uC874", "\u533A\u57DF", "\u0E42\u0E0B\u0E19"],
  Capa: ["Layer", "Camada", "Couche", "Geruza", "\u0421\u043B\u043E\u0439", "\u30EC\u30A4\u30E4\u30FC", "\uB808\uC774\uC5B4", "\u5C42", "\u0E40\u0E25\u0E40\u0E22\u0E2D\u0E23\u0E4C"],
  "Abrir archivo": ["Open file", "Abrir arquivo", "Ouvrir un fichier", "Ireki fitxategia", "\u041E\u0442\u043A\u0440\u044B\u0442\u044C \u0444\u0430\u0439\u043B", "\u30D5\u30A1\u30A4\u30EB\u3092\u958B\u304F", "\uD30C\uC77C \uC5F4\uAE30", "\u6253\u5F00\u6587\u4EF6", "\u0E40\u0E1B\u0E34\u0E14\u0E44\u0E1F\u0E25\u0E4C"],
  "Quitar capa": ["Remove layer", "Tirar camada", "Retirer la couche", "Kendu geruza", "\u0423\u0431\u0440\u0430\u0442\u044C \u0441\u043B\u043E\u0439", "\u30EC\u30A4\u30E4\u30FC\u3092\u524A\u9664", "\uB808\uC774\uC5B4 \uC81C\uAC70", "\u79FB\u9664\u5C42", "\u0E19\u0E33\u0E40\u0E25\u0E40\u0E22\u0E2D\u0E23\u0E4C\u0E2D\u0E2D\u0E01"],
  "Direcci\xF3n web del audio": ["Web address of the audio", "Endere\xE7o web do \xE1udio", "Adresse web de l\u2019audio", "Audioaren web helbidea", "\u0412\u0435\u0431-\u0430\u0434\u0440\u0435\u0441 \u0430\u0443\u0434\u0438\u043E", "\u97F3\u58F0\u306E\u30A6\u30A7\u30D6\u30A2\u30C9\u30EC\u30B9", "\uC624\uB514\uC624 \uC6F9 \uC8FC\uC18C", "\u97F3\u9891\u7684\u7F51\u5740", "\u0E17\u0E35\u0E48\u0E2D\u0E22\u0E39\u0E48\u0E40\u0E27\u0E47\u0E1A\u0E02\u0E2D\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  Cargar: ["Load", "Carregar", "Charger", "Kargatu", "\u0417\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044C", "\u8AAD\u307F\u8FBC\u3080", "\uBD88\uB7EC\uC624\uAE30", "\u52A0\u8F7D", "\u0E42\u0E2B\u0E25\u0E14"],
  Loop: ["Loop", "Loop", "Boucle", "Begizta", "\u041F\u0435\u0442\u043B\u044F", "\u30EB\u30FC\u30D7", "\uB8E8\uD504", "\u5FAA\u73AF", "\u0E25\u0E39\u0E1B"],
  Entrada: ["Start", "Entrada", "Entr\xE9e", "Sarrera", "\u0412\u0445\u043E\u0434", "\u30A2\u30BF\u30C3\u30AF\u90E8", "\uC2DC\uC791\uBD80", "\u8D77\u59CB\u6BB5", "\u0E0A\u0E48\u0E27\u0E07\u0E15\u0E49\u0E19"],
  Release: ["Release", "Release", "Rel\xE2chement", "Askatzea", "\u0417\u0430\u0442\u0443\u0445\u0430\u043D\u0438\u0435", "\u30EA\u30EA\u30FC\u30B9\u90E8", "\uB9B4\uB9AC\uC2A4\uBD80", "\u91CA\u653E\u6BB5", "\u0E0A\u0E48\u0E27\u0E07\u0E1B\u0E25\u0E48\u0E2D\u0E22"],
  "Con la altura de la nota:": ["Follows the note pitch:", "Com a altura da nota:", "Suit la hauteur de la note :", "Notaren altuerarekin:", "\u0421 \u0432\u044B\u0441\u043E\u0442\u043E\u0439 \u043D\u043E\u0442\u044B:", "\u30CE\u30FC\u30C8\u306E\u97F3\u7A0B\u306B\u8FFD\u5F93:", "\uB178\uD2B8 \uC74C\uB192\uC774 \uB530\uB984:", "\u8DDF\u968F\u97F3\u9AD8\uFF1A", "\u0E15\u0E32\u0E21\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E02\u0E2D\u0E07\u0E42\u0E19\u0E49\u0E15:"],
  "Clic en el teclado: elegir la zona \xB7 arrastrar las marcas: d\xF3nde parte, el loop y el fin": [
    "Click the keyboard: choose the zone \xB7 drag the markers: start, loop and end",
    "Clique no teclado: escolher a zona \xB7 arrastar as marcas: in\xEDcio, loop e fim",
    "Clic sur le clavier : choisir la zone \xB7 glisser les rep\xE8res : d\xE9but, boucle et fin",
    "Klik teklatuan: aukeratu eremua \xB7 arrastatu markak: hasiera, begizta eta amaiera",
    "\u0429\u0435\u043B\u0447\u043E\u043A \u043F\u043E \u043A\u043B\u0430\u0432\u0438\u0430\u0442\u0443\u0440\u0435: \u0432\u044B\u0431\u0440\u0430\u0442\u044C \u0437\u043E\u043D\u0443 \xB7 \u043F\u0435\u0440\u0435\u0442\u0430\u0441\u043A\u0438\u0432\u0430\u0442\u044C \u043C\u0435\u0442\u043A\u0438: \u043D\u0430\u0447\u0430\u043B\u043E, \u043F\u0435\u0442\u043B\u044F \u0438 \u043A\u043E\u043D\u0435\u0446",
    "\u9375\u76E4\u3092\u30AF\u30EA\u30C3\u30AF: \u30BE\u30FC\u30F3\u3092\u9078\u629E \xB7 \u30DE\u30FC\u30AB\u30FC\u3092\u30C9\u30E9\u30C3\u30B0: \u958B\u59CB\u30FB\u30EB\u30FC\u30D7\u30FB\u7D42\u4E86",
    "\uAC74\uBC18 \uD074\uB9AD: \uC874 \uC120\uD0DD \xB7 \uB9C8\uCEE4 \uB4DC\uB798\uADF8: \uC2DC\uC791, \uB8E8\uD504, \uB05D",
    "\u5355\u51FB\u952E\u76D8\uFF1A\u9009\u62E9\u533A\u57DF \xB7 \u62D6\u52A8\u6807\u8BB0\uFF1A\u8D77\u70B9\u3001\u5FAA\u73AF\u548C\u7EC8\u70B9",
    "\u0E04\u0E25\u0E34\u0E01\u0E04\u0E35\u0E22\u0E4C\u0E1A\u0E2D\u0E23\u0E4C\u0E14: \u0E40\u0E25\u0E37\u0E2D\u0E01\u0E42\u0E0B\u0E19 \xB7 \u0E25\u0E32\u0E01\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E2B\u0E21\u0E32\u0E22: \u0E08\u0E38\u0E14\u0E40\u0E23\u0E34\u0E48\u0E21 \u0E25\u0E39\u0E1B \u0E41\u0E25\u0E30\u0E08\u0E38\u0E14\u0E08\u0E1A"
  ],
  "Sin zonas: crear una de piano o de bater\xEDa": ["No zones: create a piano or drum zone", "Sem zonas: criar uma de piano ou de bateria", "Aucune zone : en cr\xE9er une de piano ou de batterie", "Eremurik ez: sortu piano- edo bateria-eremu bat", "\u041D\u0435\u0442 \u0437\u043E\u043D: \u0441\u043E\u0437\u0434\u0430\u0439\u0442\u0435 \u0437\u043E\u043D\u0443 \u0444\u043E\u0440\u0442\u0435\u043F\u0438\u0430\u043D\u043E \u0438\u043B\u0438 \u0443\u0434\u0430\u0440\u043D\u044B\u0445", "\u30BE\u30FC\u30F3\u306A\u3057: \u30D4\u30A2\u30CE\u304B\u30C9\u30E9\u30E0\u306E\u30BE\u30FC\u30F3\u3092\u4F5C\u6210", "\uC874 \uC5C6\uC74C: \uD53C\uC544\uB178 \uB610\uB294 \uB4DC\uB7FC \uC874\uC744 \uB9CC\uB4DC\uC138\uC694", "\u6CA1\u6709\u533A\u57DF\uFF1A\u521B\u5EFA\u4E00\u4E2A\u94A2\u7434\u6216\u9F13\u533A\u57DF", "\u0E44\u0E21\u0E48\u0E21\u0E35\u0E42\u0E0B\u0E19: \u0E2A\u0E23\u0E49\u0E32\u0E07\u0E42\u0E0B\u0E19\u0E40\u0E1B\u0E35\u0E22\u0E42\u0E19\u0E2B\u0E23\u0E37\u0E2D\u0E01\u0E25\u0E2D\u0E07"],
  "Sin audio: abrir un archivo o pegar una direcci\xF3n": ["No audio: open a file or paste an address", "Sem \xE1udio: abrir um arquivo ou colar um endere\xE7o", "Pas d\u2019audio : ouvrir un fichier ou coller une adresse", "Audiorik ez: ireki fitxategi bat edo itsatsi helbide bat", "\u041D\u0435\u0442 \u0430\u0443\u0434\u0438\u043E: \u043E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 \u0444\u0430\u0439\u043B \u0438\u043B\u0438 \u0432\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u0430\u0434\u0440\u0435\u0441", "\u97F3\u58F0\u306A\u3057: \u30D5\u30A1\u30A4\u30EB\u3092\u958B\u304F\u304B\u30A2\u30C9\u30EC\u30B9\u3092\u8CBC\u308A\u4ED8\u3051", "\uC624\uB514\uC624 \uC5C6\uC74C: \uD30C\uC77C\uC744 \uC5F4\uAC70\uB098 \uC8FC\uC18C\uB97C \uBD99\uC5EC\uB123\uC73C\uC138\uC694", "\u6CA1\u6709\u97F3\u9891\uFF1A\u6253\u5F00\u6587\u4EF6\u6216\u7C98\u8D34\u5730\u5740", "\u0E44\u0E21\u0E48\u0E21\u0E35\u0E40\u0E2A\u0E35\u0E22\u0E07: \u0E40\u0E1B\u0E34\u0E14\u0E44\u0E1F\u0E25\u0E4C\u0E2B\u0E23\u0E37\u0E2D\u0E27\u0E32\u0E07\u0E17\u0E35\u0E48\u0E2D\u0E22\u0E39\u0E48"],
  "no se pudo abrir": ["could not be opened", "n\xE3o foi poss\xEDvel abrir", "impossible d\u2019ouvrir", "ezin izan da ireki", "\u043D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043E\u0442\u043A\u0440\u044B\u0442\u044C", "\u958B\u3051\u307E\u305B\u3093\u3067\u3057\u305F", "\uC5F4 \uC218 \uC5C6\uC74C", "\u65E0\u6CD5\u6253\u5F00", "\u0E40\u0E1B\u0E34\u0E14\u0E44\u0E21\u0E48\u0E44\u0E14\u0E49"],
  "bajando\u2026": ["downloading\u2026", "baixando\u2026", "t\xE9l\xE9chargement\u2026", "deskargatzen\u2026", "\u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0430\u2026", "\u30C0\u30A6\u30F3\u30ED\u30FC\u30C9\u4E2D\u2026", "\uB0B4\uB824\uBC1B\uB294 \uC911\u2026", "\u4E0B\u8F7D\u4E2D\u2026", "\u0E01\u0E33\u0E25\u0E31\u0E07\u0E14\u0E32\u0E27\u0E19\u0E4C\u0E42\u0E2B\u0E25\u0E14\u2026"],
  "no queda guardado": ["not saved", "n\xE3o fica salvo", "non enregistr\xE9", "ez da gordetzen", "\u043D\u0435 \u0441\u043E\u0445\u0440\u0430\u043D\u044F\u0435\u0442\u0441\u044F", "\u4FDD\u5B58\u3055\u308C\u307E\u305B\u3093", "\uC800\uC7A5\uB418\uC9C0 \uC54A\uC74C", "\u4E0D\u4F1A\u4FDD\u5B58", "\u0E44\u0E21\u0E48\u0E44\u0E14\u0E49\u0E1A\u0E31\u0E19\u0E17\u0E36\u0E01"],
  // --- las ayudas
  "Doble clic: banda nueva o apagarla \xB7 arrastrar: mover \xB7 rueda: Q": [
    "Double-click: new band or turn it off \xB7 drag: move \xB7 wheel: Q",
    "Duplo clique: banda nova ou deslig\xE1-la \xB7 arrastar: mover \xB7 roda: Q",
    "Double-clic : nouvelle bande ou l\u2019\xE9teindre \xB7 glisser : d\xE9placer \xB7 molette : Q",
    "Klik bikoitza: banda berria edo itzali \xB7 arrastatu: mugitu \xB7 gurpila: Q",
    "\u0414\u0432\u043E\u0439\u043D\u043E\u0439 \u0449\u0435\u043B\u0447\u043E\u043A: \u043D\u043E\u0432\u0430\u044F \u043F\u043E\u043B\u043E\u0441\u0430 \u0438\u043B\u0438 \u0432\u044B\u043A\u043B\u044E\u0447\u0438\u0442\u044C \xB7 \u043F\u0435\u0440\u0435\u0442\u0430\u0449\u0438\u0442\u044C: \u0441\u0434\u0432\u0438\u043D\u0443\u0442\u044C \xB7 \u043A\u043E\u043B\u0435\u0441\u043E: Q",
    "\u30C0\u30D6\u30EB\u30AF\u30EA\u30C3\u30AF: \u30D0\u30F3\u30C9\u8FFD\u52A0\u307E\u305F\u306F\u30AA\u30D5 \xB7 \u30C9\u30E9\u30C3\u30B0: \u79FB\u52D5 \xB7 \u30DB\u30A4\u30FC\u30EB: Q",
    "\uB354\uBE14\uD074\uB9AD: \uC0C8 \uBC34\uB4DC \uB610\uB294 \uB044\uAE30 \xB7 \uB4DC\uB798\uADF8: \uC774\uB3D9 \xB7 \uD720: Q",
    "\u53CC\u51FB\uFF1A\u65B0\u5EFA\u9891\u6BB5\u6216\u5173\u95ED \xB7 \u62D6\u52A8\uFF1A\u79FB\u52A8 \xB7 \u6EDA\u8F6E\uFF1AQ",
    "\u0E14\u0E31\u0E1A\u0E40\u0E1A\u0E34\u0E25\u0E04\u0E25\u0E34\u0E01: \u0E40\u0E1E\u0E34\u0E48\u0E21\u0E41\u0E1A\u0E19\u0E14\u0E4C\u0E2B\u0E23\u0E37\u0E2D\u0E1B\u0E34\u0E14 \xB7 \u0E25\u0E32\u0E01: \u0E22\u0E49\u0E32\u0E22 \xB7 \u0E25\u0E49\u0E2D\u0E40\u0E21\u0E32\u0E2A\u0E4C: Q"
  ],
  // --- los gráficos
  "c\xF3mo est\xE1": ["before", "como est\xE1", "avant", "aurretik", "\u0434\u043E", "\u51E6\u7406\u524D", "\uCC98\uB9AC \uC804", "\u5904\u7406\u524D", "\u0E01\u0E48\u0E2D\u0E19"],
  "c\xF3mo queda": ["after", "como fica", "apr\xE8s", "ondoren", "\u043F\u043E\u0441\u043B\u0435", "\u51E6\u7406\u5F8C", "\uCC98\uB9AC \uD6C4", "\u5904\u7406\u540E", "\u0E2B\u0E25\u0E31\u0E07"],
  "c\xF3mo queda (izquierda)": ["after (left)", "como fica (esquerda)", "apr\xE8s (gauche)", "ondoren (ezkerra)", "\u043F\u043E\u0441\u043B\u0435 (\u043B\u0435\u0432\u044B\u0439)", "\u51E6\u7406\u5F8C\uFF08\u5DE6\uFF09", "\uCC98\uB9AC \uD6C4 (\uC67C\uCABD)", "\u5904\u7406\u540E\uFF08\u5DE6\uFF09", "\u0E2B\u0E25\u0E31\u0E07 (\u0E0B\u0E49\u0E32\u0E22)"],
  derecha: ["right", "direita", "droite", "eskuina", "\u043F\u0440\u0430\u0432\u044B\u0439", "\u53F3", "\uC624\uB978\uCABD", "\u53F3", "\u0E02\u0E27\u0E32"],
  reducci\u00F3n: ["reduction", "redu\xE7\xE3o", "r\xE9duction", "murrizketa", "\u0441\u043D\u0438\u0436\u0435\u043D\u0438\u0435", "\u30EA\u30C0\u30AF\u30B7\u30E7\u30F3", "\uB9AC\uB355\uC158", "\u8870\u51CF", "\u0E01\u0E32\u0E23\u0E25\u0E14\u0E17\u0E2D\u0E19"],
  Reducci\u00F3n: ["Reduction", "Redu\xE7\xE3o", "R\xE9duction", "Murrizketa", "\u0421\u043D\u0438\u0436\u0435\u043D\u0438\u0435", "\u30EA\u30C0\u30AF\u30B7\u30E7\u30F3", "\uB9AC\uB355\uC158", "\u8870\u51CF", "\u0E01\u0E32\u0E23\u0E25\u0E14\u0E17\u0E2D\u0E19"],
  "la onda del volumen (sin sonido todav\xEDa)": [
    "the volume wave (no sound yet)",
    "a onda do volume (ainda sem som)",
    "l\u2019onde du volume (pas encore de son)",
    "bolumenaren uhina (oraindik soinurik gabe)",
    "\u0432\u043E\u043B\u043D\u0430 \u0433\u0440\u043E\u043C\u043A\u043E\u0441\u0442\u0438 (\u0437\u0432\u0443\u043A\u0430 \u043F\u043E\u043A\u0430 \u043D\u0435\u0442)",
    "\u97F3\u91CF\u306E\u6CE2\u5F62\uFF08\u307E\u3060\u97F3\u306A\u3057\uFF09",
    "\uBCFC\uB968 \uD30C\uD615 (\uC544\uC9C1 \uC18C\uB9AC \uC5C6\uC74C)",
    "\u97F3\u91CF\u6CE2\u5F62\uFF08\u5C1A\u65E0\u58F0\u97F3\uFF09",
    "\u0E04\u0E25\u0E37\u0E48\u0E19\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07 (\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E21\u0E35\u0E40\u0E2A\u0E35\u0E22\u0E07)"
  ],
  "la onda del volumen de cada oreja (sin sonido todav\xEDa)": [
    "the volume wave of each ear (no sound yet)",
    "a onda do volume de cada ouvido (ainda sem som)",
    "l\u2019onde du volume de chaque oreille (pas encore de son)",
    "belarri bakoitzeko bolumenaren uhina (oraindik soinurik gabe)",
    "\u0432\u043E\u043B\u043D\u0430 \u0433\u0440\u043E\u043C\u043A\u043E\u0441\u0442\u0438 \u0434\u043B\u044F \u043A\u0430\u0436\u0434\u043E\u0433\u043E \u0443\u0445\u0430 (\u0437\u0432\u0443\u043A\u0430 \u043F\u043E\u043A\u0430 \u043D\u0435\u0442)",
    "\u5DE6\u53F3\u305D\u308C\u305E\u308C\u306E\u97F3\u91CF\u306E\u6CE2\u5F62\uFF08\u307E\u3060\u97F3\u306A\u3057\uFF09",
    "\uAC01 \uADC0\uC758 \uBCFC\uB968 \uD30C\uD615 (\uC544\uC9C1 \uC18C\uB9AC \uC5C6\uC74C)",
    "\u6BCF\u53EA\u8033\u6735\u7684\u97F3\u91CF\u6CE2\u5F62\uFF08\u5C1A\u65E0\u58F0\u97F3\uFF09",
    "\u0E04\u0E25\u0E37\u0E48\u0E19\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E02\u0E2D\u0E07\u0E41\u0E15\u0E48\u0E25\u0E30\u0E2B\u0E39 (\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E21\u0E35\u0E40\u0E2A\u0E35\u0E22\u0E07)"
  ]
};
function idioma() {
  try {
    const w = typeof window !== "undefined" ? window : null;
    const crudo = w && w.idioma || typeof document !== "undefined" && document.documentElement.lang || typeof navigator !== "undefined" && navigator.language || "es";
    const c = String(crudo).slice(0, 2).toUpperCase();
    return c === "ES" || IDIOMAS.includes(c) ? c : "ES";
  } catch (e) {
    return "ES";
  }
}
function t(texto, cual = idioma()) {
  const fila = TEXTOS[texto];
  const i = IDIOMAS.indexOf(cual);
  return fila && i >= 0 ? fila[i] : texto;
}
function tEtiqueta(texto, cual = idioma()) {
  if (TEXTOS[texto]) return t(texto, cual);
  const m = /^(Banda|Capa) (\d+)(?:: (.+))?$/.exec(String(texto));
  if (!m) return texto;
  const resto = m[3] ? m[3].split(": ").map((x) => t(x, cual)).join(": ") : "";
  return `${t(m[1], cual)} ${m[2]}${resto ? `: ${resto}` : ""}`;
}
function traducirInfo(info, cual = idioma()) {
  if (!info || cual === "ES") return info;
  const sal = {};
  for (const id of Object.keys(info)) {
    const x = info[id];
    if (!x || typeof x !== "object") {
      sal[id] = x;
      continue;
    }
    const copia = Object.assign(Object.create(Object.getPrototypeOf(x)), x);
    if (typeof x.label === "string") copia.label = tEtiqueta(x.label, cual);
    if (Array.isArray(x.choices)) copia.choices = x.choices.map((c) => t(String(c), cual));
    sal[id] = copia;
  }
  return sal;
}

// ../../wam/comun/espectros.js
var PISO = -100;
var TECHO = -10;
var entre = (x, a, b) => Math.min(b, Math.max(a, x));
function espectros(nodo) {
  const fm = nodo.context.sampleRate;
  const analizar = (salidaDelNodo) => {
    try {
      const an = new AnalyserNode(nodo.context, { fftSize: 4096, smoothingTimeConstant: 0.8 });
      nodo.connect(an, salidaDelNodo);
      return { an, datos: new Float32Array(an.frequencyBinCount), salidaDelNodo };
    } catch (e) {
      return null;
    }
  };
  const queda = analizar(0);
  const esta = nodo.numberOfOutputs > 1 ? analizar(1) : null;
  const trazo = (g, e, W, H, FX) => {
    e.an.getFloatFrequencyData(e.datos);
    const d = e.datos;
    const binHz = fm / e.an.fftSize;
    let hay = false;
    g.beginPath();
    for (let px = 0; px <= W; px++) {
      const pos = FX(px) / binHz;
      const i0 = Math.min(d.length - 2, Math.floor(pos));
      const i1 = Math.min(d.length - 1, Math.max(i0 + 1, Math.floor(FX(px + 1) / binHz)));
      let x;
      if (i1 === i0 + 1) x = d[i0] + (d[i1] - d[i0]) * (pos - i0);
      else {
        x = d[i0];
        for (let i = i0 + 1; i <= i1; i++) if (d[i] > x) x = d[i];
      }
      if (!(x > PISO)) x = PISO;
      else hay = true;
      const y = H - (entre(x, PISO, TECHO) - PISO) / (TECHO - PISO) * (H - 2);
      if (px === 0) g.moveTo(px, y);
      else g.lineTo(px, y);
    }
    return hay;
  };
  return {
    // Dibuja los dos espectros y su leyenda en un gráfico de W×H con el eje `FX` (px → Hz) y
    // los colores ya resueltos `C` (coloresDe).
    dibujar(g, W, H, C, FX) {
      let hayEsta = false;
      let hayQueda = false;
      if (esta && trazo(g, esta, W, H, FX)) {
        hayEsta = true;
        g.lineTo(W, H);
        g.lineTo(0, H);
        g.closePath();
        g.fillStyle = C.traza;
        g.globalAlpha = 0.6;
        g.fill();
        g.globalAlpha = 1;
      }
      if (queda && trazo(g, queda, W, H, FX)) {
        hayQueda = true;
        g.strokeStyle = C.tinta2;
        g.lineWidth = 1.25;
        g.stroke();
        g.lineWidth = 1;
      }
      if (!hayEsta && !hayQueda) return false;
      g.font = "11px system-ui, sans-serif";
      g.textBaseline = "alphabetic";
      g.textAlign = "right";
      g.fillStyle = C.tinta2;
      g.fillText(t("c\xF3mo queda"), W - 6, 14);
      const a1 = W - 6 - g.measureText(t("c\xF3mo queda")).width;
      g.strokeStyle = C.tinta2;
      g.lineWidth = 1.25;
      g.beginPath();
      g.moveTo(a1 - 18, 10.5);
      g.lineTo(a1 - 5, 10.5);
      g.stroke();
      g.lineWidth = 1;
      if (esta) {
        g.fillText(t("c\xF3mo est\xE1"), a1 - 28, 14);
        const a2 = a1 - 28 - g.measureText(t("c\xF3mo est\xE1")).width;
        g.fillStyle = C.traza;
        g.fillRect(a2 - 16, 6, 11, 9);
      }
      g.textAlign = "left";
      return true;
    },
    // Si el anfitrión rearmó sus cables (desconectó todo y volvió a conectar), los analizadores
    // se vuelven a colgar; conectar dos veces lo mismo no hace nada.
    recolgar() {
      for (const e of [queda, esta]) {
        if (!e) continue;
        try {
          nodo.connect(e.an, e.salidaDelNodo);
        } catch (err) {
        }
      }
    },
    soltar() {
      for (const e of [queda, esta]) {
        if (!e) continue;
        try {
          nodo.disconnect(e.an);
        } catch (err) {
        }
      }
    }
  };
}

// ../../wam/ecualizador/caratula.js
var { TIPOS, PENDIENTES, conGanancia, esCorte, etapas, qEtapa, coefs, magnitud } = nucleoEq();
var F_MIN = 20;
var F_MAX = 2e4;
var RANGO = 24;
var hz = (f) => f < 1e3 ? `${Math.round(f)} Hz` : `${numero(f / 1e3, f < 1e4 ? 2 : 1)} kHz`;
var dB = (x) => `${x > 0 ? "+" : ""}${numero(x, 1)} dB`;
var entre2 = (x, a, b) => Math.min(b, Math.max(a, x));
async function crearCaratula(nodo) {
  const fm = nodo.context.sampleRate;
  const leidos = await nodo.getParameterValues(false);
  const lee = (id, porDefecto) => leidos && leidos[id] ? Number(leidos[id].value) : porDefecto;
  const B = [];
  for (let i = 0; i < BANDAS; i++) {
    const n = i + 1;
    B.push({
      on: lee(`b${n}on`, 0) >= 0.5,
      tipo: Math.round(lee(`b${n}tipo`, 0)),
      frec: lee(`b${n}frec`, FRECUENCIAS[i]),
      gan: lee(`b${n}gan`, 0),
      q: lee(`b${n}q`, 1),
      pend: Math.round(lee(`b${n}pend`, 0)),
      c: [new Float64Array(5), new Float64Array(5), new Float64Array(5), new Float64Array(5)]
    });
  }
  let salida = lee("salida", 0);
  let sel = B.findIndex((b) => b.on);
  let sucio = true;
  const ponerBanda = (i, campos) => {
    const cambios = {};
    for (const campo of Object.keys(campos)) {
      B[i][campo] = campos[campo];
      const id = `b${i + 1}${campo}`;
      cambios[id] = { id, value: campo === "on" ? campos[campo] ? 1 : 0 : campos[campo], normalized: false };
    }
    sucio = true;
    void nodo.setParameterValues(cambios);
  };
  const caja = el(
    "div",
    `display:inline-flex;flex-direction:column;box-sizing:border-box;width:558px;user-select:none;background:${v("fondo")};color:${v("tinta")};border:1px solid ${v("borde")};font:12px/1.3 var(--pzw-letra,system-ui,sans-serif);`
  );
  const cabecera = el("div", `display:flex;align-items:baseline;gap:8px;padding:6px 10px;border-bottom:1px solid ${v("borde")};`);
  cabecera.append(
    el("span", "font-weight:bold;font-size:13px;", t("Ecualizador")),
    el("span", `margin-left:auto;color:${v("tinta2")};font-size:11px;`, t("Doble clic: banda nueva o apagarla \xB7 arrastrar: mover \xB7 rueda: Q"))
  );
  const grafico = lienzo(536, 220);
  grafico.c.style.cursor = "crosshair";
  grafico.c.style.touchAction = "none";
  const marcoGrafico = el("div", "padding:10px 10px 8px;");
  marcoGrafico.append(grafico.c);
  const W = grafico.ancho;
  const H = grafico.alto;
  const X = (f) => Math.log(f / F_MIN) / Math.log(F_MAX / F_MIN) * W;
  const FX = (x) => F_MIN * (F_MAX / F_MIN) ** (x / W);
  const Y = (g) => H / 2 - g / RANGO * (H / 2 - 10);
  const GY = (y) => (H / 2 - y) / (H / 2 - 10) * RANGO;
  const punto = (b) => [X(b.frec), Y(conGanancia(b.tipo) ? b.gan : 0)];
  const franja = el("div", `display:flex;align-items:center;gap:10px;padding:7px 10px;border-top:1px solid ${v("borde")};`);
  const botones = el("div", "display:flex;gap:3px;");
  const boton = [];
  for (let i = 0; i < BANDAS; i++) {
    const b = el(
      "button",
      `width:20px;height:20px;box-sizing:border-box;padding:0;border-radius:0;cursor:pointer;font:inherit;font-size:11px;color:${v("tinta")};`,
      String(i + 1)
    );
    b.type = "button";
    b.setAttribute("aria-label", `${t("Banda")} ${i + 1}`);
    b.addEventListener("click", () => {
      sel = i;
      pintarFranja();
    });
    boton.push(b);
    botones.append(b);
  }
  const encendida = interruptor({ nombre: t("Encendida"), porDefecto: false, alCambiar: (si) => sel >= 0 && (ponerBanda(sel, { on: si }), pintarFranja()) });
  const tipo = elegidor({ nombre: t("Tipo de banda"), opciones: TIPOS.map((x) => t(x)), alCambiar: (t2) => sel >= 0 && (ponerBanda(sel, { tipo: t2 }), pintarFranja()) });
  const pend = elegidor({ nombre: t("Pendiente del corte"), opciones: PENDIENTES.map((x) => t(x)), alCambiar: (x) => sel >= 0 && ponerBanda(sel, { pend: x }) });
  franja.append(botones, encendida.el, tipo.el, pend.el);
  const fila = el("div", `display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;padding:4px 10px 10px;`);
  const pFrec = perilla({ nombre: t("Frecuencia"), min: F_MIN, max: F_MAX, paso: 1, log: true, porDefecto: 1e3, formato: hz, alCambiar: (x) => sel >= 0 && ponerBanda(sel, { frec: x }) });
  const pGan = perilla({ nombre: t("Ganancia"), min: -RANGO, max: RANGO, paso: 0.1, porDefecto: 0, formato: dB, alCambiar: (x) => sel >= 0 && ponerBanda(sel, { gan: x }) });
  const pQ = perilla({ nombre: t("Q"), min: 0.1, max: 18, paso: 0.01, log: true, porDefecto: 1, formato: (x) => numero(x, 2), alCambiar: (x) => sel >= 0 && ponerBanda(sel, { q: x }) });
  const pSalida = perilla({
    nombre: t("Salida"),
    min: -RANGO,
    max: RANGO,
    paso: 0.1,
    porDefecto: 0,
    formato: dB,
    alCambiar: (x) => {
      salida = x;
      sucio = true;
      void nodo.setParameterValues({ salida: { id: "salida", value: x, normalized: false } });
    }
  });
  pSalida.poner(salida);
  pSalida.el.style.borderLeft = `1px solid ${v("borde")}`;
  fila.append(pFrec.el, pGan.el, pQ.el, pSalida.el);
  const apagar = (e, si) => {
    e.style.opacity = si ? "0.35" : "";
    e.style.pointerEvents = si ? "none" : "";
  };
  function pintarFranja() {
    for (let i = 0; i < BANDAS; i++) {
      boton[i].style.background = B[i].on ? v("acento") : v("pantalla");
      boton[i].style.border = i === sel ? `2px solid ${v("tinta")}` : `1px solid ${v("borde")}`;
      boton[i].style.fontWeight = i === sel ? "bold" : "";
    }
    const b = sel >= 0 ? B[sel] : null;
    for (const e of [encendida.el, tipo.el, pFrec.el, pQ.el]) apagar(e, !b);
    apagar(pGan.el, !b || !conGanancia(b.tipo));
    pend.el.style.visibility = b && esCorte(b.tipo) ? "" : "hidden";
    if (!b) return;
    encendida.poner(b.on);
    tipo.poner(b.tipo);
    pend.poner(b.pend);
    pFrec.poner(b.frec);
    pGan.poner(b.gan);
    pQ.poner(b.q);
  }
  caja.append(cabecera, marcoGrafico, franja, fila);
  pintarFranja();
  const lugar = (ev) => {
    const r = grafico.c.getBoundingClientRect();
    return [(ev.clientX - r.left) * W / r.width, (ev.clientY - r.top) * H / r.height];
  };
  const bandaEn = (x, y) => {
    let mejor = -1;
    let dMejor = 121;
    for (let i = 0; i < BANDAS; i++) {
      if (!B[i].on) continue;
      const [px, py] = punto(B[i]);
      const d = (px - x) ** 2 + (py - y) ** 2;
      if (d < dMejor) {
        dMejor = d;
        mejor = i;
      }
    }
    return mejor;
  };
  let arrastrando = -1;
  grafico.c.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0) return;
    const [x, y] = lugar(ev);
    const i = bandaEn(x, y);
    if (i < 0) return;
    sel = i;
    arrastrando = i;
    try {
      grafico.c.setPointerCapture(ev.pointerId);
    } catch (err) {
    }
    pintarFranja();
    ev.preventDefault();
  });
  grafico.c.addEventListener("pointermove", (ev) => {
    if (arrastrando < 0) return;
    const [x, y] = lugar(ev);
    const b = B[arrastrando];
    const campos = { frec: Math.round(entre2(FX(x), F_MIN, F_MAX)) };
    if (conGanancia(b.tipo)) campos.gan = Math.round(entre2(GY(y), -RANGO, RANGO) * 10) / 10;
    ponerBanda(arrastrando, campos);
    pFrec.poner(b.frec);
    pGan.poner(b.gan);
  });
  const soltarBanda = () => arrastrando = -1;
  grafico.c.addEventListener("pointerup", soltarBanda);
  grafico.c.addEventListener("pointercancel", soltarBanda);
  grafico.c.addEventListener("dblclick", (ev) => {
    const [x, y] = lugar(ev);
    const i = bandaEn(x, y);
    if (i >= 0) {
      ponerBanda(i, { on: false });
      if (sel === i) sel = B.findIndex((b) => b.on);
    } else {
      const libre = B.findIndex((b) => !b.on);
      if (libre < 0) return;
      const frec = Math.round(entre2(FX(x), F_MIN, F_MAX));
      const t2 = frec < 40 ? 3 : frec > 12e3 ? 4 : 0;
      ponerBanda(libre, { tipo: t2, frec, gan: t2 === 0 ? Math.round(entre2(GY(y), -RANGO, RANGO) * 10) / 10 : 0, q: t2 === 0 ? 1 : 0.71, on: true });
      sel = libre;
    }
    pintarFranja();
  });
  grafico.c.addEventListener(
    "wheel",
    (ev) => {
      if (sel < 0 || !B[sel].on) return;
      ev.preventDefault();
      const q = Math.round(entre2(B[sel].q * (ev.deltaY < 0 ? 1.12 : 1 / 1.12), 0.1, 18) * 100) / 100;
      ponerBanda(sel, { q });
      pQ.poner(q);
    },
    { passive: false }
  );
  const esp = espectros(nodo);
  const curva = new Float32Array(W + 1);
  let C = coloresDe(caja);
  let cuadros = 0;
  const calcular = () => {
    curva.fill(salida);
    for (const b of B) {
      if (!b.on) continue;
      const n = etapas(b.tipo, b.pend);
      for (let s = 0; s < n; s++) {
        coefs(b.c[s], b.tipo, b.frec, b.gan, qEtapa(b.q, s, n), fm);
        for (let px = 0; px <= W; px++) curva[px] += magnitud(b.c[s], FX(px), fm);
      }
    }
    sucio = false;
  };
  const dibujar = () => {
    const g = grafico.g;
    g.fillStyle = C.pantalla;
    g.fillRect(0, 0, W, H);
    g.lineWidth = 1;
    g.font = "11px system-ui, sans-serif";
    g.textBaseline = "alphabetic";
    for (const f of [50, 100, 200, 500, 1e3, 2e3, 5e3, 1e4]) {
      const x = Math.round(X(f)) + 0.5;
      g.strokeStyle = C.traza;
      g.globalAlpha = f === 100 || f === 1e3 || f === 1e4 ? 0.9 : 0.45;
      g.beginPath();
      g.moveTo(x, 1);
      g.lineTo(x, H - 1);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = C.tinta2;
    g.textAlign = "left";
    for (const [f, t2] of [[100, "100"], [1e3, "1 k"], [1e4, "10 k"]]) g.fillText(t2, X(f) + 3, H - 4);
    for (const db of [-12, 12]) {
      const y = Math.round(Y(db)) + 0.5;
      g.strokeStyle = C.traza;
      g.globalAlpha = 0.45;
      g.beginPath();
      g.moveTo(1, y);
      g.lineTo(W - 1, y);
      g.stroke();
      g.globalAlpha = 1;
      g.fillText(db > 0 ? "+12" : "\u221212", 4, y - 3);
    }
    esp.dibujar(g, W, H, C, FX);
    g.strokeStyle = C.borde;
    g.beginPath();
    g.moveTo(1, Math.round(Y(0)) + 0.5);
    g.lineTo(W - 1, Math.round(Y(0)) + 0.5);
    g.stroke();
    g.beginPath();
    for (let px = 0; px <= W; px++) {
      const y = entre2(Y(curva[px]), 0, H);
      if (px === 0) g.moveTo(px, y);
      else g.lineTo(px, y);
    }
    g.strokeStyle = C.acento;
    g.lineWidth = 2;
    g.stroke();
    g.lineTo(W, Y(0));
    g.lineTo(0, Y(0));
    g.closePath();
    g.fillStyle = C.acento;
    g.globalAlpha = 0.15;
    g.fill();
    g.globalAlpha = 1;
    g.lineWidth = 1;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "bold 11px system-ui, sans-serif";
    for (let i = 0; i < BANDAS; i++) {
      if (!B[i].on) continue;
      const [x, y] = punto(B[i]);
      g.beginPath();
      g.arc(x, y, 8, 0, Math.PI * 2);
      g.fillStyle = i === sel ? C.tinta : C.acento;
      g.fill();
      g.fillStyle = i === sel ? C.pantalla : C.tinta;
      g.fillText(String(i + 1), x, y + 0.5);
    }
    g.strokeStyle = C.borde;
    g.strokeRect(0.5, 0.5, W - 1, H - 1);
  };
  let cuadro = 0;
  let reloj = 0;
  let visto = false;
  const soltar = () => {
    if (!cuadro && !reloj) return;
    cancelAnimationFrame(cuadro);
    clearInterval(reloj);
    cuadro = 0;
    reloj = 0;
    esp.soltar();
  };
  const pintar = () => {
    if (caja.isConnected) visto = true;
    else if (visto) return soltar();
    if (cuadros++ % 60 === 0) C = coloresDe(caja);
    if (sucio) calcular();
    dibujar();
    cuadro = requestAnimationFrame(pintar);
  };
  const CAMPOS = ["on", "tipo", "frec", "gan", "q", "pend"];
  reloj = setInterval(() => {
    esp.recolgar();
    nodo.getParameterValues(false).then((vals) => {
      if (!vals || !reloj) return;
      let cambio = false;
      for (let i = 0; i < BANDAS; i++) {
        if (i === arrastrando) continue;
        if (i === sel && (pFrec.agarrada() || pGan.agarrada() || pQ.agarrada() || tipo.agarrada() || pend.agarrada())) continue;
        for (const campo of CAMPOS) {
          const dato = vals[`b${i + 1}${campo}`];
          if (!dato) continue;
          const entero = campo === "tipo" || campo === "pend";
          const x = campo === "on" ? Number(dato.value) >= 0.5 : entero ? Math.round(Number(dato.value)) : Number(dato.value);
          if (campo === "on" || entero ? x === B[i][campo] : Math.abs(x - B[i][campo]) < 1e-4) continue;
          B[i][campo] = x;
          cambio = true;
        }
      }
      if (vals.salida && !pSalida.agarrada() && Math.abs(Number(vals.salida.value) - salida) > 1e-4) {
        salida = Number(vals.salida.value);
        pSalida.poner(salida);
        cambio = true;
      }
      if (!cambio) return;
      if (sel < 0) sel = B.findIndex((b) => b.on);
      sucio = true;
      pintarFranja();
    });
  }, 500);
  cuadro = requestAnimationFrame(pintar);
  caja._pzSoltar = soltar;
  return caja;
}

// ../../wam/ecualizador/index.js
function paramsVisiblesPz(estado) {
  const pv = estado && estado.parameterValues || {};
  const ids = [];
  for (let b = 1; b <= BANDAS; b++) {
    const on = pv[`b${b}on`] ? Number(pv[`b${b}on`].value) >= 0.5 : false;
    if (on) ids.push(`b${b}on`, `b${b}tipo`, `b${b}frec`, `b${b}gan`, `b${b}q`, `b${b}pend`);
  }
  ids.push("salida");
  return ids;
}
var mandados = /* @__PURE__ */ new WeakMap();
var NodoEq = class extends WamNode {
  // Los nombres de los parámetros y sus opciones en el idioma de la página (el hilo de audio los
  // declara en castellano: no sabe de idiomas). Ver `comun/idiomas.js`.
  async getParameterInfo(...ids) {
    return traducirInfo(await super.getParameterInfo(...ids));
  }
  static addModules(contexto, moduleId) {
    let p = mandados.get(contexto);
    if (!p) {
      p = (async () => {
        await super.addModules(contexto, moduleId);
        await mandarConFunciones(contexto.audioWorklet, dspEq, moduleId, nucleoEq);
        await mandarConFunciones(contexto.audioWorklet, procesadorEq, moduleId, nucleoEq);
      })();
      mandados.set(contexto, p);
      p.catch(() => mandados.delete(contexto));
    }
    return p;
  }
  constructor(modulo) {
    super(modulo, {
      numberOfInputs: 1,
      // la salida 0 es el sonido ecualizado; la 1, la entrada sin tocar, para el espectro
      numberOfOutputs: 2,
      outputChannelCount: [2, 1],
      channelCount: 2,
      channelCountMode: "explicit",
      channelInterpretation: "speakers"
    });
  }
};
var Ecualizador = class extends WebAudioModule_default {
  async initialize(estado) {
    Object.assign(this._descriptor, descriptor_default);
    if (!this._audioNode) this.audioNode = await this.createAudioNode(estado);
    this.initialized = true;
    return this;
  }
  async createAudioNode(estado) {
    await NodoEq.addModules(this.audioContext, this.moduleId);
    const nodo = new NodoEq(this);
    await nodo._initialize();
    if (estado) await nodo.setState(estado);
    return nodo;
  }
  async createGui() {
    return crearCaratula(this.audioNode);
  }
  destroyGui(gui) {
    if (gui && gui._pzSoltar) gui._pzSoltar();
  }
};
export {
  Ecualizador as default,
  paramsVisiblesPz
};
