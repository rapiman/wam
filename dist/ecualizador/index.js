// node_modules/@webaudiomodules/sdk/dist/index.js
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

// ecualizador/descriptor.json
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

// comun/hilo.js
function mandarConFunciones(audioWorklet, fn, moduleId, ...cosas) {
  const args = cosas.map((c) => `, ${typeof c === "function" ? c.toString() : JSON.stringify(c === void 0 ? null : c)}`).join("");
  const texto = `(${fn.toString()})(${JSON.stringify(moduleId)}${args});`;
  const url = URL.createObjectURL(new Blob([texto], { type: "text/javascript" }));
  return audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url));
}

// ecualizador/nucleo.js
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

// ecualizador/procesador.js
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

// comun/controles.js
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

// comun/idiomas.js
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
  // --- los presets de Wirwir (antes «Sampler») (2026-11-26)
  "Bajo de sierra": ["Saw bass", "Baixo serra", "Basse en dents de scie", "Zerra-baxua", "\u041F\u0438\u043B\u043E\u043E\u0431\u0440\u0430\u0437\u043D\u044B\u0439 \u0431\u0430\u0441", "\u30CE\u30B3\u30AE\u30EA\u6CE2\u30D9\u30FC\u30B9", "\uD1B1\uB2C8\uD30C \uBCA0\uC774\uC2A4", "\u952F\u9F7F\u6CE2\u8D1D\u65AF", "\u0E40\u0E1A\u0E2A\u0E04\u0E25\u0E37\u0E48\u0E19\u0E1F\u0E31\u0E19\u0E40\u0E25\u0E37\u0E48\u0E2D\u0E22"],
  Cuerdas: ["Strings", "Cordas", "Cordes", "Hariak", "\u0421\u0442\u0440\u0443\u043D\u043D\u044B\u0435", "\u30B9\u30C8\u30EA\u30F3\u30B0\u30B9", "\uC2A4\uD2B8\uB9C1", "\u5F26\u4E50", "\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E2A\u0E32\u0E22"],
  \u00D3rgano: ["Organ", "\xD3rg\xE3o", "Orgue", "Organoa", "\u041E\u0440\u0433\u0430\u043D", "\u30AA\u30EB\u30AC\u30F3", "\uC624\uB974\uAC04", "\u98CE\u7434", "\u0E2D\u0E2D\u0E23\u0E4C\u0E41\u0E01\u0E19"],
  Punteo: ["Pluck", "Dedilhado", "Pinc\xE9", "Punteatua", "\u0429\u0438\u043F\u043E\u043A", "\u30D7\u30E9\u30C3\u30AF", "\uD50C\uB7ED", "\u62E8\u5F26", "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E14\u0E35\u0E14"],
  "Solista cuadrado": ["Square lead", "Solo quadrado", "Lead carr\xE9", "Bakarlari karratua", "\u041A\u0432\u0430\u0434\u0440\u0430\u0442\u043D\u044B\u0439 \u043B\u0438\u0434", "\u77E9\u5F62\u6CE2\u30EA\u30FC\u30C9", "\uC0AC\uAC01\uD30C \uB9AC\uB4DC", "\u65B9\u6CE2\u4E3B\u97F3", "\u0E25\u0E35\u0E14\u0E04\u0E25\u0E37\u0E48\u0E19\u0E2A\u0E35\u0E48\u0E40\u0E2B\u0E25\u0E35\u0E48\u0E22\u0E21"],
  "Coro de vocales": ["Vowel choir", "Coro de vogais", "Ch\u0153ur de voyelles", "Bokal-korua", "\u0425\u043E\u0440 \u0433\u043B\u0430\u0441\u043D\u044B\u0445", "\u6BCD\u97F3\u306E\u30B3\u30FC\u30E9\u30B9", "\uBAA8\uC74C \uD569\uCC3D", "\u5143\u97F3\u5408\u5531", "\u0E04\u0E2D\u0E23\u0E31\u0E2A\u0E2A\u0E23\u0E30"],
  "Bajo a banda": ["Bass to band", "Baixo a banda", "Basse vers bande", "Baxua bandara", "\u0411\u0430\u0441 \u0432 \u043F\u043E\u043B\u043E\u0441\u0443", "\u30D9\u30FC\u30B9\u304B\u3089\u30D0\u30F3\u30C9\u3078", "\uBCA0\uC774\uC2A4\uC5D0\uC11C \uBC34\uB4DC\uB85C", "\u8D1D\u65AF\u5230\u5E26\u901A", "\u0E40\u0E1A\u0E2A\u0E2A\u0E39\u0E48\u0E41\u0E1A\u0E19\u0E14\u0E4C"],
  "Peine que gira": ["Turning comb", "Pente que gira", "Peigne tournant", "Orrazi biraka", "\u0412\u0440\u0430\u0449\u0430\u044E\u0449\u0438\u0439\u0441\u044F \u0433\u0440\u0435\u0431\u0435\u043D\u044C", "\u56DE\u308B\u30B3\u30FC\u30E0", "\uB3C4\uB294 \uBE57", "\u65CB\u8F6C\u68B3\u72B6", "\u0E2B\u0E27\u0E35\u0E2B\u0E21\u0E38\u0E19"],
  "Fase lenta": ["Slow phase", "Fase lenta", "Phase lente", "Fase motela", "\u041C\u0435\u0434\u043B\u0435\u043D\u043D\u0430\u044F \u0444\u0430\u0437\u0430", "\u30B9\u30ED\u30FC\u30D5\u30A7\u30A4\u30BA", "\uB290\uB9B0 \uC704\uC0C1", "\u6162\u76F8\u4F4D", "\u0E40\u0E1F\u0E2A\u0E0A\u0E49\u0E32"],
  "Marimba de madera": ["Wooden marimba", "Marimba de madeira", "Marimba en bois", "Egurrezko marinba", "\u0414\u0435\u0440\u0435\u0432\u044F\u043D\u043D\u0430\u044F \u043C\u0430\u0440\u0438\u043C\u0431\u0430", "\u6728\u306E\u30DE\u30EA\u30F3\u30D0", "\uB098\uBB34 \uB9C8\uB9BC\uBC14", "\u6728\u7434\u9A6C\u6797\u5DF4", "\u0E21\u0E32\u0E23\u0E34\u0E21\u0E1A\u0E32\u0E44\u0E21\u0E49"],
  "Campana de metal": ["Metal bell", "Sino de metal", "Cloche de m\xE9tal", "Metalezko kanpaia", "\u041C\u0435\u0442\u0430\u043B\u043B\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u043A\u043E\u043B\u043E\u043A\u043E\u043B", "\u91D1\u5C5E\u306E\u9418", "\uAE08\uC18D \uC885", "\u91D1\u5C5E\u949F", "\u0E23\u0E30\u0E06\u0E31\u0E07\u0E42\u0E25\u0E2B\u0E30"],
  "Radio vieja": ["Old radio", "R\xE1dio velho", "Vieille radio", "Irrati zaharra", "\u0421\u0442\u0430\u0440\u043E\u0435 \u0440\u0430\u0434\u0438\u043E", "\u53E4\u3044\u30E9\u30B8\u30AA", "\uB0A1\uC740 \uB77C\uB514\uC624", "\u8001\u6536\u97F3\u673A", "\u0E27\u0E34\u0E17\u0E22\u0E38\u0E40\u0E01\u0E48\u0E32"],
  "Cuerdas anchas": ["Wide strings", "Cordas largas", "Cordes larges", "Soka zabalak", "\u0428\u0438\u0440\u043E\u043A\u0438\u0435 \u0441\u0442\u0440\u0443\u043D\u043D\u044B\u0435", "\u30EF\u30A4\u30C9\u30B9\u30C8\u30EA\u30F3\u30B0\u30B9", "\uB113\uC740 \uD604\uC545", "\u5BBD\u5F26\u4E50", "\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E2A\u0E32\u0E22\u0E01\u0E27\u0E49\u0E32\u0E07"],
  Metales: ["Brass", "Metais", "Cuivres", "Metalak", "\u041C\u0435\u0434\u043D\u044B\u0435", "\u30D6\u30E9\u30B9", "\uAE08\uAD00", "\u94DC\u7BA1", "\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E40\u0E1B\u0E48\u0E32\u0E17\u0E2D\u0E07\u0E40\u0E2B\u0E25\u0E37\u0E2D\u0E07"],
  "Arpegio de pasos": ["Step arpeggio", "Arpejo de passos", "Arp\xE8ge en pas", "Urratsen arpegioa", "\u0410\u0440\u043F\u0435\u0434\u0436\u0438\u043E \u043F\u043E \u0448\u0430\u0433\u0430\u043C", "\u30B9\u30C6\u30C3\u30D7\u306E\u30A2\u30EB\u30DA\u30B8\u30AA", "\uC2A4\uD15D \uC544\uB974\uD398\uC9C0\uC624", "\u6B65\u8FDB\u7436\u97F3", "\u0E2D\u0E32\u0E23\u0E4C\u0E40\u0E1B\u0E08\u0E08\u0E34\u0E42\u0E2D\u0E41\u0E1A\u0E1A\u0E2A\u0E40\u0E15\u0E47\u0E1B"],
  Viento: ["Wind", "Vento", "Vent", "Haizea", "\u0412\u0435\u0442\u0435\u0440", "\u98A8", "\uBC14\uB78C", "\u98CE", "\u0E25\u0E21"],
  "Sync que canta": ["Singing sync", "Sync que canta", "Sync qui chante", "Kantatzen duen sync", "\u041F\u043E\u044E\u0449\u0438\u0439 \u0441\u0438\u043D\u043A", "\u6B4C\u3046\u30B7\u30F3\u30AF", "\uB178\uB798\uD558\uB294 \uC2F1\uD06C", "\u6B4C\u5531\u540C\u6B65", "\u0E0B\u0E34\u0E07\u0E01\u0E4C\u0E17\u0E35\u0E48\u0E23\u0E49\u0E2D\u0E07\u0E40\u0E1E\u0E25\u0E07"],
  "Pad que respira": ["Breathing pad", "Pad que respira", "Pad qui respire", "Arnasten duen pad-a", "\u0414\u044B\u0448\u0430\u0449\u0438\u0439 \u043F\u044D\u0434", "\u547C\u5438\u3059\u308B\u30D1\u30C3\u30C9", "\uC228\uC26C\uB294 \uD328\uB4DC", "\u547C\u5438\u7684\u94FA\u5E95", "\u0E41\u0E1E\u0E14\u0E17\u0E35\u0E48\u0E2B\u0E32\u0E22\u0E43\u0E08"],
  "Bajo con sub": ["Sub bass", "Baixo com sub", "Basse avec sub", "Baxua sub-ekin", "\u0411\u0430\u0441 \u0441 \u0441\u0430\u0431\u043E\u043C", "\u30B5\u30D6\u4ED8\u304D\u30D9\u30FC\u30B9", "\uC11C\uBE0C \uBCA0\uC774\uC2A4", "\u5E26\u526F\u632F\u8361\u7684\u8D1D\u65AF", "\u0E40\u0E1A\u0E2A\u0E01\u0E31\u0E1A\u0E0B\u0E31\u0E1A"],
  "Golpe de caja": ["Snare hit", "Golpe de caixa", "Coup de caisse claire", "Danbor-kolpea", "\u0423\u0434\u0430\u0440 \u043C\u0430\u043B\u043E\u0433\u043E \u0431\u0430\u0440\u0430\u0431\u0430\u043D\u0430", "\u30B9\u30CD\u30A2\u306E\u4E00\u6253", "\uC2A4\uB124\uC5B4 \uD0C0\uACA9", "\u519B\u9F13\u4E00\u51FB", "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E15\u0E35\u0E2A\u0E41\u0E19\u0E23\u0E4C"],
  // --- la onda dibujada de Wirwir (2026-11-29)
  Dibujada: ["Drawn", "Desenhada", "Dessin\xE9e", "Marraztua", "\u041D\u0430\u0440\u0438\u0441\u043E\u0432\u0430\u043D\u043D\u0430\u044F", "\u624B\u63CF\u304D", "\uC9C1\uC811 \uADF8\uB9AC\uAE30", "\u624B\u7ED8", "\u0E27\u0E32\u0E14\u0E40\u0E2D\u0E07"],
  Arm\u00F3nicos: ["Harmonics", "Harm\xF4nicos", "Harmoniques", "Harmonikoak", "\u0413\u0430\u0440\u043C\u043E\u043D\u0438\u043A\u0438", "\u500D\u97F3", "\uBC30\uC74C", "\u8C10\u6CE2", "\u0E2E\u0E32\u0E23\u0E4C\u0E21\u0E2D\u0E19\u0E34\u0E01"],
  "Partir de:": ["Start from:", "Partir de:", "Partir de :", "Abiapuntua:", "\u041D\u0430\u0447\u0430\u0442\u044C \u0441:", "\u5143\u306B\u3059\u308B:", "\uC2DC\uC791 \uBAA8\uC591:", "\u8D77\u59CB\u5F62\u72B6:", "\u0E40\u0E23\u0E34\u0E48\u0E21\u0E08\u0E32\u0E01:"],
  Saxo: ["Sax", "Sax", "Saxo", "Saxoa", "\u0421\u0430\u043A\u0441\u043E\u0444\u043E\u043D", "\u30B5\u30C3\u30AF\u30B9", "\uC0C9\uC18C\uD3F0", "\u8428\u514B\u65AF", "\u0E41\u0E0B\u0E47\u0E01\u0E42\u0E0B\u0E42\u0E1F\u0E19"],
  "Barrido sync": ["Sync sweep", "Varredura sync", "Balayage sync", "Sync ekorketa", "\u0421\u0438\u043D\u043A-\u0441\u0432\u0438\u043F", "\u30B7\u30F3\u30AF\u30B9\u30A4\u30FC\u30D7", "\uC2F1\uD06C \uC2A4\uC715", "\u540C\u6B65\u626B\u9891", "\u0E0B\u0E34\u0E07\u0E01\u0E4C\u0E2A\u0E27\u0E35\u0E1B"],
  Sync: ["Sync", "Sync", "Sync", "Sync", "\u0421\u0438\u043D\u0445\u0440.", "\u30B7\u30F3\u30AF", "\uC2F1\uD06C", "\u540C\u6B65", "\u0E0B\u0E34\u0E07\u0E01\u0E4C"],
  "Sync por la envolvente de altura": ["Sync by the pitch envelope", "Sync pela envolvente de altura", "Sync par l\u2019enveloppe de hauteur", "Sync tonu-inguratzailearen arabera", "\u0421\u0438\u043D\u0445\u0440. \u043E\u0442 \u043E\u0433\u0438\u0431\u0430\u044E\u0449\u0435\u0439 \u0432\u044B\u0441\u043E\u0442\u044B", "\u30D4\u30C3\u30C1\u30A8\u30F3\u30D9\u30ED\u30FC\u30D7\u306B\u3088\u308B\u30B7\u30F3\u30AF", "\uD53C\uCE58 \uC5D4\uBCA8\uB85C\uD504\uC5D0 \uB530\uB978 \uC2F1\uD06C", "\u7531\u97F3\u9AD8\u5305\u7EDC\u63A7\u5236\u540C\u6B65", "\u0E0B\u0E34\u0E07\u0E01\u0E4C\u0E15\u0E32\u0E21\u0E40\u0E2D\u0E19\u0E40\u0E27\u0E42\u0E25\u0E1B\u0E02\u0E2D\u0E07\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  "Sync por altura": ["Sync by pitch", "Sync por altura", "Sync par hauteur", "Sync tonuz", "\u0421\u0438\u043D\u0445\u0440. \u0432\u044B\u0441\u043E\u0442\u043E\u0439", "\u30D4\u30C3\u30C1\u3067\u30B7\u30F3\u30AF", "\uD53C\uCE58\uB85C \uC2F1\uD06C", "\u97F3\u9AD8\u540C\u6B65", "\u0E0B\u0E34\u0E07\u0E01\u0E4C\u0E15\u0E32\u0E21\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  // --- la fila de ondas de Wirwir (2026-11-29)
  "Posici\xF3n de la onda": ["Wave position", "Posi\xE7\xE3o da onda", "Position de l\u2019onde", "Uhinaren posizioa", "\u041F\u043E\u0437\u0438\u0446\u0438\u044F \u0432\u043E\u043B\u043D\u044B", "\u6CE2\u5F62\u306E\u4F4D\u7F6E", "\uD30C\uD615 \uC704\uCE58", "\u6CE2\u5F62\u4F4D\u7F6E", "\u0E15\u0E33\u0E41\u0E2B\u0E19\u0E48\u0E07\u0E04\u0E25\u0E37\u0E48\u0E19"],
  "Posici\xF3n": ["Position", "Posi\xE7\xE3o", "Position", "Posizioa", "\u041F\u043E\u0437\u0438\u0446\u0438\u044F", "\u4F4D\u7F6E", "\uC704\uCE58", "\u4F4D\u7F6E", "\u0E15\u0E33\u0E41\u0E2B\u0E19\u0E48\u0E07"],
  "Posici\xF3n de la onda por la envolvente de altura": ["Wave position by the pitch envelope", "Posi\xE7\xE3o da onda pela envolvente de altura", "Position de l\u2019onde par l\u2019enveloppe de hauteur", "Uhinaren posizioa tonu-inguratzailearen arabera", "\u041F\u043E\u0437\u0438\u0446\u0438\u044F \u0432\u043E\u043B\u043D\u044B \u043E\u0442 \u043E\u0433\u0438\u0431\u0430\u044E\u0449\u0435\u0439 \u0432\u044B\u0441\u043E\u0442\u044B", "\u30D4\u30C3\u30C1\u30A8\u30F3\u30D9\u30ED\u30FC\u30D7\u306B\u3088\u308B\u6CE2\u5F62\u306E\u4F4D\u7F6E", "\uD53C\uCE58 \uC5D4\uBCA8\uB85C\uD504\uC5D0 \uB530\uB978 \uD30C\uD615 \uC704\uCE58", "\u7531\u97F3\u9AD8\u5305\u7EDC\u63A7\u5236\u6CE2\u5F62\u4F4D\u7F6E", "\u0E15\u0E33\u0E41\u0E2B\u0E19\u0E48\u0E07\u0E04\u0E25\u0E37\u0E48\u0E19\u0E15\u0E32\u0E21\u0E40\u0E2D\u0E19\u0E40\u0E27\u0E42\u0E25\u0E1B\u0E02\u0E2D\u0E07\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  "Posici\xF3n por altura": ["Position by pitch", "Posi\xE7\xE3o por altura", "Position par hauteur", "Posizioa tonuz", "\u041F\u043E\u0437\u0438\u0446\u0438\u044F \u0432\u044B\u0441\u043E\u0442\u043E\u0439", "\u30D4\u30C3\u30C1\u3067\u4F4D\u7F6E", "\uD53C\uCE58\uB85C \uC704\uCE58", "\u97F3\u9AD8\u63A7\u5236\u4F4D\u7F6E", "\u0E15\u0E33\u0E41\u0E2B\u0E19\u0E48\u0E07\u0E15\u0E32\u0E21\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  "Ondas:": ["Waves:", "Ondas:", "Ondes :", "Uhinak:", "\u0412\u043E\u043B\u043D\u044B:", "\u6CE2\u5F62:", "\uD30C\uD615:", "\u6CE2\u5F62:", "\u0E04\u0E25\u0E37\u0E48\u0E19:"],
  "Agregar una onda": ["Add a wave", "Adicionar uma onda", "Ajouter une onde", "Gehitu uhin bat", "\u0414\u043E\u0431\u0430\u0432\u0438\u0442\u044C \u0432\u043E\u043B\u043D\u0443", "\u6CE2\u5F62\u3092\u8FFD\u52A0", "\uD30C\uD615 \uCD94\uAC00", "\u6DFB\u52A0\u6CE2\u5F62", "\u0E40\u0E1E\u0E34\u0E48\u0E21\u0E04\u0E25\u0E37\u0E48\u0E19"],
  "Quitar esta onda": ["Remove this wave", "Tirar esta onda", "Retirer cette onde", "Kendu uhin hau", "\u0423\u0431\u0440\u0430\u0442\u044C \u044D\u0442\u0443 \u0432\u043E\u043B\u043D\u0443", "\u3053\u306E\u6CE2\u5F62\u3092\u524A\u9664", "\uC774 \uD30C\uD615 \uC81C\uAC70", "\u79FB\u9664\u6B64\u6CE2\u5F62", "\u0E19\u0E33\u0E04\u0E25\u0E37\u0E48\u0E19\u0E19\u0E35\u0E49\u0E2D\u0E2D\u0E01"],
  "Con dos o m\xE1s ondas, \xABPosici\xF3n\xBB pasa de una a otra mientras suena la nota": [
    "With two or more waves, \u201CPosition\u201D moves from one to the next while the note sounds",
    "Com duas ou mais ondas, \xABPosi\xE7\xE3o\xBB passa de uma a outra enquanto a nota soa",
    "Avec deux ondes ou plus, \xAB Position \xBB passe de l\u2019une \xE0 l\u2019autre pendant que la note sonne",
    "Bi uhin edo gehiagorekin, \xABPosizioa\xBB batetik bestera igarotzen da notak jotzen duen bitartean",
    "\u0421 \u0434\u0432\u0443\u043C\u044F \u0438 \u0431\u043E\u043B\u0435\u0435 \u0432\u043E\u043B\u043D\u0430\u043C\u0438 \xAB\u041F\u043E\u0437\u0438\u0446\u0438\u044F\xBB \u043F\u0435\u0440\u0435\u0445\u043E\u0434\u0438\u0442 \u043E\u0442 \u043E\u0434\u043D\u043E\u0439 \u043A \u0434\u0440\u0443\u0433\u043E\u0439, \u043F\u043E\u043A\u0430 \u0437\u0432\u0443\u0447\u0438\u0442 \u043D\u043E\u0442\u0430",
    "\u6CE2\u5F62\u304C2\u3064\u4EE5\u4E0A\u3042\u308B\u3068\u3001\u300C\u4F4D\u7F6E\u300D\u3067\u97F3\u304C\u9CF4\u3063\u3066\u3044\u308B\u9593\u306B\u6CE2\u5F62\u304B\u3089\u6CE2\u5F62\u3078\u79FB\u308A\u307E\u3059",
    "\uD30C\uD615\uC774 \uB458 \uC774\uC0C1\uC774\uBA74 \xAB\uC704\uCE58\xBB\uAC00 \uC74C\uC774 \uC6B8\uB9AC\uB294 \uB3D9\uC548 \uD55C \uD30C\uD615\uC5D0\uC11C \uB2E4\uC74C \uD30C\uD615\uC73C\uB85C \uB118\uC5B4\uAC11\uB2C8\uB2E4",
    "\u6709\u4E24\u4E2A\u6216\u66F4\u591A\u6CE2\u5F62\u65F6\uFF0C\u201C\u4F4D\u7F6E\u201D\u4F1A\u5728\u97F3\u7B26\u53D1\u58F0\u65F6\u4ECE\u4E00\u4E2A\u8FC7\u6E21\u5230\u53E6\u4E00\u4E2A",
    "\u0E40\u0E21\u0E37\u0E48\u0E2D\u0E21\u0E35\u0E04\u0E25\u0E37\u0E48\u0E19\u0E15\u0E31\u0E49\u0E07\u0E41\u0E15\u0E48\u0E2A\u0E2D\u0E07\u0E04\u0E25\u0E37\u0E48\u0E19\u0E02\u0E36\u0E49\u0E19\u0E44\u0E1B \xAB\u0E15\u0E33\u0E41\u0E2B\u0E19\u0E48\u0E07\xBB \u0E08\u0E30\u0E40\u0E25\u0E37\u0E48\u0E2D\u0E19\u0E08\u0E32\u0E01\u0E04\u0E25\u0E37\u0E48\u0E19\u0E2B\u0E19\u0E36\u0E48\u0E07\u0E44\u0E1B\u0E2D\u0E35\u0E01\u0E04\u0E25\u0E37\u0E48\u0E19\u0E02\u0E13\u0E30\u0E17\u0E35\u0E48\u0E42\u0E19\u0E49\u0E15\u0E14\u0E31\u0E07\u0E2D\u0E22\u0E39\u0E48"
  ],
  // --- el unísono de Wirwir (2026-11-29)
  Un\u00EDsono: ["Unison", "Un\xEDssono", "Unisson", "Unisonoa", "\u0423\u043D\u0438\u0441\u043E\u043D", "\u30E6\u30CB\u30BE\u30F3", "\uC720\uB2C8\uC98C", "\u9F50\u594F", "\u0E22\u0E39\u0E19\u0E34\u0E0B\u0E31\u0E19"],
  "Voces del un\xEDsono": ["Unison voices", "Vozes do un\xEDssono", "Voix de l\u2019unisson", "Unisonoaren ahotsak", "\u0413\u043E\u043B\u043E\u0441\u0430 \u0443\u043D\u0438\u0441\u043E\u043D\u0430", "\u30E6\u30CB\u30BE\u30F3\u306E\u30DC\u30A4\u30B9\u6570", "\uC720\uB2C8\uC98C \uBCF4\uC774\uC2A4", "\u9F50\u594F\u58F0\u90E8", "\u0E08\u0E33\u0E19\u0E27\u0E19\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E22\u0E39\u0E19\u0E34\u0E0B\u0E31\u0E19"],
  Voces: ["Voices", "Vozes", "Voix", "Ahotsak", "\u0413\u043E\u043B\u043E\u0441\u0430", "\u30DC\u30A4\u30B9", "\uBCF4\uC774\uC2A4", "\u58F0\u90E8", "\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  "Apertura de afinaci\xF3n del un\xEDsono": ["Unison detune spread", "Abertura de afina\xE7\xE3o do un\xEDssono", "\xC9cart d\u2019accord de l\u2019unisson", "Unisonoaren afinazio-zabalera", "\u0420\u0430\u0437\u0431\u0440\u043E\u0441 \u0441\u0442\u0440\u043E\u044F \u0443\u043D\u0438\u0441\u043E\u043D\u0430", "\u30E6\u30CB\u30BE\u30F3\u306E\u30C7\u30C1\u30E5\u30FC\u30F3\u5E45", "\uC720\uB2C8\uC98C \uB514\uD2A0 \uD3ED", "\u9F50\u594F\u5931\u8C10\u5BBD\u5EA6", "\u0E0A\u0E48\u0E27\u0E07\u0E14\u0E35\u0E08\u0E39\u0E19\u0E02\u0E2D\u0E07\u0E22\u0E39\u0E19\u0E34\u0E0B\u0E31\u0E19"],
  Apertura: ["Spread", "Abertura", "\xC9cart", "Zabalera", "\u0420\u0430\u0437\u0431\u0440\u043E\u0441", "\u5E45", "\uD3ED", "\u5BBD\u5EA6", "\u0E0A\u0E48\u0E27\u0E07"],
  "Apertura est\xE9reo del un\xEDsono": ["Unison stereo spread", "Abertura est\xE9reo do un\xEDssono", "Largeur st\xE9r\xE9o de l\u2019unisson", "Unisonoaren estereo-zabalera", "\u0421\u0442\u0435\u0440\u0435\u043E\u0448\u0438\u0440\u0438\u043D\u0430 \u0443\u043D\u0438\u0441\u043E\u043D\u0430", "\u30E6\u30CB\u30BE\u30F3\u306E\u30B9\u30C6\u30EC\u30AA\u5E45", "\uC720\uB2C8\uC98C \uC2A4\uD14C\uB808\uC624 \uD3ED", "\u9F50\u594F\u7ACB\u4F53\u58F0\u5BBD\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E01\u0E27\u0E49\u0E32\u0E07\u0E2A\u0E40\u0E15\u0E2D\u0E23\u0E34\u0E42\u0E2D\u0E02\u0E2D\u0E07\u0E22\u0E39\u0E19\u0E34\u0E0B\u0E31\u0E19"],
  Est\u00E9reo: ["Stereo", "Est\xE9reo", "St\xE9r\xE9o", "Estereoa", "\u0421\u0442\u0435\u0440\u0435\u043E", "\u30B9\u30C6\u30EC\u30AA", "\uC2A4\uD14C\uB808\uC624", "\u7ACB\u4F53\u58F0", "\u0E2A\u0E40\u0E15\u0E2D\u0E23\u0E34\u0E42\u0E2D"],
  "Sierra ancha": ["Wide saw", "Serra larga", "Scie large", "Zerra zabala", "\u0428\u0438\u0440\u043E\u043A\u0430\u044F \u043F\u0438\u043B\u0430", "\u30EF\u30A4\u30C9\u30BD\u30A6", "\uC640\uC774\uB4DC \uD1B1\uB2C8\uD30C", "\u5BBD\u952F\u9F7F\u6CE2", "\u0E04\u0E25\u0E37\u0E48\u0E19\u0E1F\u0E31\u0E19\u0E40\u0E25\u0E37\u0E48\u0E2D\u0E22\u0E01\u0E27\u0E49\u0E32\u0E07"],
  // --- la matriz de Wirwir (2026-11-30)
  Matriz: ["Matrix", "Matriz", "Matrice", "Matrizea", "\u041C\u0430\u0442\u0440\u0438\u0446\u0430", "\u30DE\u30C8\u30EA\u30AF\u30B9", "\uB9E4\uD2B8\uB9AD\uC2A4", "\u77E9\u9635", "\u0E40\u0E21\u0E17\u0E23\u0E34\u0E01\u0E0B\u0E4C"],
  Ruta: ["Route", "Rota", "Route", "Bidea", "\u041C\u0430\u0440\u0448\u0440\u0443\u0442", "\u30EB\u30FC\u30C8", "\uACBD\uB85C", "\u8DEF\u7531", "\u0E40\u0E2A\u0E49\u0E19\u0E17\u0E32\u0E07"],
  fuente: ["source", "fonte", "source", "iturria", "\u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A", "\u30BD\u30FC\u30B9", "\uC18C\uC2A4", "\u6E90", "\u0E41\u0E2B\u0E25\u0E48\u0E07"],
  destino: ["destination", "destino", "destination", "helmuga", "\u043D\u0430\u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435", "\u884C\u304D\u5148", "\uB300\uC0C1", "\u76EE\u6807", "\u0E1B\u0E25\u0E32\u0E22\u0E17\u0E32\u0E07"],
  capa: ["layer", "camada", "couche", "geruza", "\u0441\u043B\u043E\u0439", "\u30EC\u30A4\u30E4\u30FC", "\uB808\uC774\uC5B4", "\u5C42", "\u0E40\u0E25\u0E40\u0E22\u0E2D\u0E23\u0E4C"],
  cantidad: ["amount", "quantidade", "quantit\xE9", "kopurua", "\u0432\u0435\u043B\u0438\u0447\u0438\u043D\u0430", "\u91CF", "\uC591", "\u91CF", "\u0E1B\u0E23\u0E34\u0E21\u0E32\u0E13"],
  Cantidad: ["Amount", "Quantidade", "Quantit\xE9", "Kopurua", "\u0412\u0435\u043B\u0438\u0447\u0438\u043D\u0430", "\u91CF", "\uC591", "\u91CF", "\u0E1B\u0E23\u0E34\u0E21\u0E32\u0E13"],
  Todas: ["All", "Todas", "Toutes", "Guztiak", "\u0412\u0441\u0435", "\u3059\u3079\u3066", "\uBAA8\uB450", "\u5168\u90E8", "\u0E17\u0E31\u0E49\u0E07\u0E2B\u0E21\u0E14"],
  Ninguna: ["None", "Nenhuma", "Aucune", "Bat ere ez", "\u041D\u0435\u0442", "\u306A\u3057", "\uC5C6\uC74C", "\u65E0", "\u0E44\u0E21\u0E48\u0E21\u0E35"],
  "Envolvente de volumen": ["Volume envelope", "Envolvente de volume", "Enveloppe de volume", "Bolumen-inguratzailea", "\u041E\u0433\u0438\u0431\u0430\u044E\u0449\u0430\u044F \u0433\u0440\u043E\u043C\u043A\u043E\u0441\u0442\u0438", "\u97F3\u91CF\u30A8\u30F3\u30D9\u30ED\u30FC\u30D7", "\uBCFC\uB968 \uC5D4\uBCA8\uB85C\uD504", "\u97F3\u91CF\u5305\u7EDC", "\u0E40\u0E2D\u0E19\u0E40\u0E27\u0E42\u0E25\u0E1B\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  "Envolvente de filtro": ["Filter envelope", "Envolvente do filtro", "Enveloppe du filtre", "Iragazki-inguratzailea", "\u041E\u0433\u0438\u0431\u0430\u044E\u0449\u0430\u044F \u0444\u0438\u043B\u044C\u0442\u0440\u0430", "\u30D5\u30A3\u30EB\u30BF\u30FC\u30A8\u30F3\u30D9\u30ED\u30FC\u30D7", "\uD544\uD130 \uC5D4\uBCA8\uB85C\uD504", "\u6EE4\u6CE2\u5668\u5305\u7EDC", "\u0E40\u0E2D\u0E19\u0E40\u0E27\u0E42\u0E25\u0E1B\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C"],
  "Envolvente de altura": ["Pitch envelope", "Envolvente de altura", "Enveloppe de hauteur", "Tonu-inguratzailea", "\u041E\u0433\u0438\u0431\u0430\u044E\u0449\u0430\u044F \u0432\u044B\u0441\u043E\u0442\u044B", "\u30D4\u30C3\u30C1\u30A8\u30F3\u30D9\u30ED\u30FC\u30D7", "\uD53C\uCE58 \uC5D4\uBCA8\uB85C\uD504", "\u97F3\u9AD8\u5305\u7EDC", "\u0E40\u0E2D\u0E19\u0E40\u0E27\u0E42\u0E25\u0E1B\u0E02\u0E2D\u0E07\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  "Azar por nota": ["Random per note", "Aleat\xF3rio por nota", "Al\xE9atoire par note", "Ausazkoa notako", "\u0421\u043B\u0443\u0447\u0430\u0439\u043D\u043E\u0435 \u043D\u0430 \u043D\u043E\u0442\u0443", "\u30CE\u30FC\u30C8\u3054\u3068\u306E\u30E9\u30F3\u30C0\u30E0", "\uB178\uD2B8\uBCC4 \uB79C\uB364", "\u6BCF\u97F3\u7B26\u968F\u673A", "\u0E2A\u0E38\u0E48\u0E21\u0E15\u0E48\u0E2D\u0E42\u0E19\u0E49\u0E15"],
  "Rueda de modulaci\xF3n": ["Mod wheel", "Roda de modula\xE7\xE3o", "Molette de modulation", "Modulazio-gurpila", "\u041A\u043E\u043B\u0435\u0441\u043E \u043C\u043E\u0434\u0443\u043B\u044F\u0446\u0438\u0438", "\u30E2\u30B8\u30E5\u30EC\u30FC\u30B7\u30E7\u30F3\u30DB\u30A4\u30FC\u30EB", "\uBAA8\uB4C8\uB808\uC774\uC158 \uD720", "\u8C03\u5236\u8F6E", "\u0E27\u0E07\u0E25\u0E49\u0E2D\u0E21\u0E2D\u0E14\u0E39\u0E40\u0E25\u0E0A\u0E31\u0E19"],
  Aftertouch: ["Aftertouch", "Aftertouch", "Aftertouch", "Aftertouch-a", "\u0410\u0444\u0442\u0435\u0440\u0442\u0430\u0447", "\u30A2\u30D5\u30BF\u30FC\u30BF\u30C3\u30C1", "\uC560\uD504\uD130\uD130\uCE58", "\u89E6\u540E", "\u0E2D\u0E32\u0E1F\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E17\u0E31\u0E0A"],
  "Apertura del un\xEDsono": ["Unison spread", "Abertura do un\xEDssono", "\xC9cart de l\u2019unisson", "Unisonoaren zabalera", "\u0420\u0430\u0437\u0431\u0440\u043E\u0441 \u0443\u043D\u0438\u0441\u043E\u043D\u0430", "\u30E6\u30CB\u30BE\u30F3\u306E\u5E45", "\uC720\uB2C8\uC98C \uD3ED", "\u9F50\u594F\u5BBD\u5EA6", "\u0E0A\u0E48\u0E27\u0E07\u0E22\u0E39\u0E19\u0E34\u0E0B\u0E31\u0E19"],
  "Ancho de pulso": ["Pulse width", "Largura de pulso", "Largeur d\u2019impulsion", "Pultsu-zabalera", "\u0428\u0438\u0440\u0438\u043D\u0430 \u0438\u043C\u043F\u0443\u043B\u044C\u0441\u0430", "\u30D1\u30EB\u30B9\u5E45", "\uD384\uC2A4 \uD3ED", "\u8109\u51B2\u5BBD\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E01\u0E27\u0E49\u0E32\u0E07\u0E1E\u0E31\u0E25\u0E2A\u0E4C"],
  "Cada ruta lleva una fuente a un destino, en una capa o en las tres; la cantidad puede ser negativa": [
    "Each route sends a source to a destination, on one layer or all three; the amount can be negative",
    "Cada rota leva uma fonte a um destino, numa camada ou nas tr\xEAs; a quantidade pode ser negativa",
    "Chaque route envoie une source vers une destination, sur une couche ou les trois ; la quantit\xE9 peut \xEAtre n\xE9gative",
    "Bide bakoitzak iturri bat helmuga batera eramaten du, geruza batean edo hiruretan; kopurua negatiboa izan daiteke",
    "\u041A\u0430\u0436\u0434\u044B\u0439 \u043C\u0430\u0440\u0448\u0440\u0443\u0442 \u043D\u0430\u043F\u0440\u0430\u0432\u043B\u044F\u0435\u0442 \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A \u043A \u043D\u0430\u0437\u043D\u0430\u0447\u0435\u043D\u0438\u044E, \u043D\u0430 \u043E\u0434\u0438\u043D \u0441\u043B\u043E\u0439 \u0438\u043B\u0438 \u043D\u0430 \u0432\u0441\u0435 \u0442\u0440\u0438; \u0432\u0435\u043B\u0438\u0447\u0438\u043D\u0430 \u043C\u043E\u0436\u0435\u0442 \u0431\u044B\u0442\u044C \u043E\u0442\u0440\u0438\u0446\u0430\u0442\u0435\u043B\u044C\u043D\u043E\u0439",
    "\u5404\u30EB\u30FC\u30C8\u306F\u30BD\u30FC\u30B9\u3092\u884C\u304D\u5148\u3078\u9001\u308A\u307E\u3059\uFF081\u3064\u306E\u30EC\u30A4\u30E4\u30FC\u304B3\u3064\u5168\u90E8\uFF09\u3002\u91CF\u306F\u30DE\u30A4\u30CA\u30B9\u306B\u3082\u3067\u304D\u307E\u3059",
    "\uAC01 \uACBD\uB85C\uB294 \uC18C\uC2A4\uB97C \uB300\uC0C1\uC73C\uB85C \uBCF4\uB0C5\uB2C8\uB2E4(\uB808\uC774\uC5B4 \uD558\uB098 \uB610\uB294 \uC138 \uAC1C \uBAA8\uB450). \uC591\uC740 \uC74C\uC218\uB3C4 \uB429\uB2C8\uB2E4",
    "\u6BCF\u6761\u8DEF\u7531\u628A\u4E00\u4E2A\u6E90\u9001\u5230\u4E00\u4E2A\u76EE\u6807\uFF0C\u4F5C\u7528\u4E8E\u4E00\u5C42\u6216\u5168\u90E8\u4E09\u5C42\uFF1B\u91CF\u53EF\u4EE5\u4E3A\u8D1F",
    "\u0E41\u0E15\u0E48\u0E25\u0E30\u0E40\u0E2A\u0E49\u0E19\u0E17\u0E32\u0E07\u0E2A\u0E48\u0E07\u0E41\u0E2B\u0E25\u0E48\u0E07\u0E44\u0E1B\u0E22\u0E31\u0E07\u0E1B\u0E25\u0E32\u0E22\u0E17\u0E32\u0E07 \u0E43\u0E19\u0E40\u0E25\u0E40\u0E22\u0E2D\u0E23\u0E4C\u0E40\u0E14\u0E35\u0E22\u0E27\u0E2B\u0E23\u0E37\u0E2D\u0E17\u0E31\u0E49\u0E07\u0E2A\u0E32\u0E21 \u0E1B\u0E23\u0E34\u0E21\u0E32\u0E13\u0E15\u0E34\u0E14\u0E25\u0E1A\u0E44\u0E14\u0E49"
  ],
  "La velocidad de los vaivenes solo la mueven el otro vaiv\xE9n, la rueda y el aftertouch del canal": [
    "LFO speed is only moved by the other LFO, the mod wheel and channel aftertouch",
    "A velocidade dos LFOs s\xF3 \xE9 movida pelo outro LFO, pela roda e pelo aftertouch do canal",
    "La vitesse des LFO n\u2019est modul\xE9e que par l\u2019autre LFO, la molette et l\u2019aftertouch du canal",
    "LFOen abiadura beste LFOak, gurpilak eta kanaleko aftertouch-ak bakarrik mugitzen dute",
    "\u0421\u043A\u043E\u0440\u043E\u0441\u0442\u044C LFO \u043C\u0435\u043D\u044F\u044E\u0442 \u0442\u043E\u043B\u044C\u043A\u043E \u0434\u0440\u0443\u0433\u043E\u0439 LFO, \u043A\u043E\u043B\u0435\u0441\u043E \u0438 \u0430\u0444\u0442\u0435\u0440\u0442\u0430\u0447 \u043A\u0430\u043D\u0430\u043B\u0430",
    "LFO\u306E\u901F\u3055\u3092\u52D5\u304B\u305B\u308B\u306E\u306F\u3001\u3082\u3046\u4E00\u65B9\u306ELFO\u3001\u30DB\u30A4\u30FC\u30EB\u3001\u30C1\u30E3\u30F3\u30CD\u30EB\u306E\u30A2\u30D5\u30BF\u30FC\u30BF\u30C3\u30C1\u3060\u3051\u3067\u3059",
    "LFO \uC18D\uB3C4\uB294 \uB2E4\uB978 LFO, \uD720, \uCC44\uB110 \uC560\uD504\uD130\uD130\uCE58\uB9CC \uC6C0\uC9C1\uC785\uB2C8\uB2E4",
    "LFO \u901F\u5EA6\u53EA\u53D7\u53E6\u4E00\u4E2A LFO\u3001\u8C03\u5236\u8F6E\u548C\u901A\u9053\u89E6\u540E\u63A7\u5236",
    "\u0E04\u0E27\u0E32\u0E21\u0E40\u0E23\u0E47\u0E27\u0E02\u0E2D\u0E07 LFO \u0E1B\u0E23\u0E31\u0E1A\u0E44\u0E14\u0E49\u0E40\u0E09\u0E1E\u0E32\u0E30\u0E08\u0E32\u0E01 LFO \u0E2D\u0E35\u0E01\u0E15\u0E31\u0E27 \u0E27\u0E07\u0E25\u0E49\u0E2D \u0E41\u0E25\u0E30\u0E2D\u0E32\u0E1F\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E17\u0E31\u0E0A\u0E02\u0E2D\u0E07\u0E41\u0E0A\u0E19\u0E40\u0E19\u0E25"
  ],
  // --- más del Massive en Wirwir (2026-11-30)
  "Modo de voces": ["Voice mode", "Modo de vozes", "Mode de voix", "Ahots-modua", "\u0420\u0435\u0436\u0438\u043C \u0433\u043E\u043B\u043E\u0441\u043E\u0432", "\u30DC\u30A4\u30B9\u30E2\u30FC\u30C9", "\uBCF4\uC774\uC2A4 \uBAA8\uB4DC", "\u53D1\u58F0\u6A21\u5F0F", "\u0E42\u0E2B\u0E21\u0E14\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  Modo: ["Mode", "Modo", "Mode", "Modua", "\u0420\u0435\u0436\u0438\u043C", "\u30E2\u30FC\u30C9", "\uBAA8\uB4DC", "\u6A21\u5F0F", "\u0E42\u0E2B\u0E21\u0E14"],
  Polif\u00F3nico: ["Poly", "Polif\xF4nico", "Polyphonique", "Polifonikoa", "\u041F\u043E\u043B\u0438\u0444\u043E\u043D\u0438\u044F", "\u30DD\u30EA", "\uD3F4\uB9AC", "\u590D\u97F3", "\u0E42\u0E1E\u0E25\u0E35"],
  Mono: ["Mono", "Mono", "Mono", "Monoa", "\u041C\u043E\u043D\u043E", "\u30E2\u30CE", "\uBAA8\uB178", "\u5355\u97F3", "\u0E42\u0E21\u0E42\u0E19"],
  Ligado: ["Legato", "Legato", "Legato", "Legatoa", "\u041B\u0435\u0433\u0430\u0442\u043E", "\u30EC\u30AC\u30FC\u30C8", "\uB808\uAC00\uD1A0", "\u8FDE\u594F", "\u0E40\u0E25\u0E01\u0E32\u0E42\u0E15"],
  Portamento: ["Portamento", "Portamento", "Portamento", "Portamentoa", "\u041F\u043E\u0440\u0442\u0430\u043C\u0435\u043D\u0442\u043E", "\u30DD\u30EB\u30BF\u30E1\u30F3\u30C8", "\uD3EC\uB974\uD0C0\uBA58\uD1A0", "\u6ED1\u97F3", "\u0E1E\u0E2D\u0E23\u0E4C\u0E15\u0E32\u0E40\u0E21\u0E19\u0E42\u0E15"],
  "Color del ruido": ["Noise color", "Cor do ru\xEDdo", "Couleur du bruit", "Zarataren kolorea", "\u0426\u0432\u0435\u0442 \u0448\u0443\u043C\u0430", "\u30CE\u30A4\u30BA\u306E\u8272", "\uB178\uC774\uC988 \uC0C9", "\u566A\u58F0\u989C\u8272", "\u0E2A\u0E35\u0E02\u0E2D\u0E07\u0E19\u0E2D\u0E22\u0E2A\u0E4C"],
  Blanco: ["White", "Branco", "Blanc", "Zuria", "\u0411\u0435\u043B\u044B\u0439", "\u30DB\u30EF\u30A4\u30C8", "\uD654\uC774\uD2B8", "\u767D", "\u0E02\u0E32\u0E27"],
  Rosa: ["Pink", "Rosa", "Rose", "Arrosa", "\u0420\u043E\u0437\u043E\u0432\u044B\u0439", "\u30D4\u30F3\u30AF", "\uD551\uD06C", "\u7C89\u7EA2", "\u0E0A\u0E21\u0E1E\u0E39"],
  Caf\u00E9: ["Brown", "Marrom", "Brun", "Marroia", "\u041A\u043E\u0440\u0438\u0447\u043D\u0435\u0432\u044B\u0439", "\u30D6\u30E9\u30A6\u30F3", "\uBE0C\uB77C\uC6B4", "\u68D5", "\u0E19\u0E49\u0E33\u0E15\u0E32\u0E25"],
  Paso: ["Step", "Passo", "Pas", "Urratsa", "\u0428\u0430\u0433", "\u30B9\u30C6\u30C3\u30D7", "\uC2A4\uD15D", "\u6B65", "\u0E2A\u0E40\u0E15\u0E47\u0E1B"],
  Pasos: ["Steps", "Passos", "Pas", "Urratsak", "\u0428\u0430\u0433\u0438", "\u30B9\u30C6\u30C3\u30D7", "\uC2A4\uD15D", "\u6B65\u8FDB", "\u0E2A\u0E40\u0E15\u0E47\u0E1B"],
  "Velocidad de los pasos": ["Step rate", "Velocidade dos passos", "Vitesse des pas", "Urratsen abiadura", "\u0421\u043A\u043E\u0440\u043E\u0441\u0442\u044C \u0448\u0430\u0433\u043E\u0432", "\u30B9\u30C6\u30C3\u30D7\u306E\u901F\u3055", "\uC2A4\uD15D \uC18D\uB3C4", "\u6B65\u8FDB\u901F\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E40\u0E23\u0E47\u0E27\u0E2A\u0E40\u0E15\u0E47\u0E1B"],
  "Largo de los pasos": ["Step length", "Comprimento dos passos", "Longueur des pas", "Urratsen luzera", "\u0414\u043B\u0438\u043D\u0430 \u0448\u0430\u0433\u043E\u0432", "\u30B9\u30C6\u30C3\u30D7\u306E\u9577\u3055", "\uC2A4\uD15D \uAE38\uC774", "\u6B65\u8FDB\u957F\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E22\u0E32\u0E27\u0E2A\u0E40\u0E15\u0E47\u0E1B"],
  "Suavizado de los pasos": ["Step smoothing", "Suaviza\xE7\xE3o dos passos", "Lissage des pas", "Urratsen leuntzea", "\u0421\u0433\u043B\u0430\u0436\u0438\u0432\u0430\u043D\u0438\u0435 \u0448\u0430\u0433\u043E\u0432", "\u30B9\u30C6\u30C3\u30D7\u306E\u30B9\u30E0\u30FC\u30B8\u30F3\u30B0", "\uC2A4\uD15D \uC2A4\uBB34\uB529", "\u6B65\u8FDB\u5E73\u6ED1", "\u0E04\u0E27\u0E32\u0E21\u0E19\u0E38\u0E48\u0E21\u0E02\u0E2D\u0E07\u0E2A\u0E40\u0E15\u0E47\u0E1B"],
  Suavizado: ["Smoothing", "Suaviza\xE7\xE3o", "Lissage", "Leuntzea", "\u0421\u0433\u043B\u0430\u0436\u0438\u0432\u0430\u043D\u0438\u0435", "\u30B9\u30E0\u30FC\u30B8\u30F3\u30B0", "\uC2A4\uBB34\uB529", "\u5E73\u6ED1", "\u0E04\u0E27\u0E32\u0E21\u0E19\u0E38\u0E48\u0E21"],
  "1/8 tresillo": ["1/8 triplet", "1/8 tercina", "1/8 triolet", "1/8 hirukotea", "1/8 \u0442\u0440\u0438\u043E\u043B\u044C", "1/8 \u4E09\u9023", "1/8 \uC14B\uC787\uB2E8", "1/8 \u4E09\u8FDE\u97F3", "1/8 \u0E17\u0E23\u0E34\u0E1B\u0E40\u0E25\u0E47\u0E15"],
  "1/16 tresillo": ["1/16 triplet", "1/16 tercina", "1/16 triolet", "1/16 hirukotea", "1/16 \u0442\u0440\u0438\u043E\u043B\u044C", "1/16 \u4E09\u9023", "1/16 \uC14B\uC787\uB2E8", "1/16 \u4E09\u8FDE\u97F3", "1/16 \u0E17\u0E23\u0E34\u0E1B\u0E40\u0E25\u0E47\u0E15"],
  "Modulaci\xF3n por la capa anterior": ["Modulation by the previous layer", "Modula\xE7\xE3o pela camada anterior", "Modulation par la couche pr\xE9c\xE9dente", "Aurreko geruzaren modulazioa", "\u041C\u043E\u0434\u0443\u043B\u044F\u0446\u0438\u044F \u043F\u0440\u0435\u0434\u044B\u0434\u0443\u0449\u0438\u043C \u0441\u043B\u043E\u0435\u043C", "\u524D\u306E\u30EC\u30A4\u30E4\u30FC\u306B\u3088\u308B\u30E2\u30B8\u30E5\u30EC\u30FC\u30B7\u30E7\u30F3", "\uC774\uC804 \uB808\uC774\uC5B4\uC5D0 \uC758\uD55C \uBAA8\uB4C8\uB808\uC774\uC158", "\u7531\u4E0A\u4E00\u5C42\u8C03\u5236", "\u0E21\u0E2D\u0E14\u0E39\u0E40\u0E25\u0E15\u0E08\u0E32\u0E01\u0E40\u0E25\u0E40\u0E22\u0E2D\u0E23\u0E4C\u0E01\u0E48\u0E2D\u0E19\u0E2B\u0E19\u0E49\u0E32"],
  Modulaci\u00F3n: ["Modulation", "Modula\xE7\xE3o", "Modulation", "Modulazioa", "\u041C\u043E\u0434\u0443\u043B\u044F\u0446\u0438\u044F", "\u30E2\u30B8\u30E5\u30EC\u30FC\u30B7\u30E7\u30F3", "\uBAA8\uB4C8\uB808\uC774\uC158", "\u8C03\u5236", "\u0E21\u0E2D\u0E14\u0E39\u0E40\u0E25\u0E0A\u0E31\u0E19"],
  "Cantidad de modulaci\xF3n por la capa anterior": ["Amount of modulation by the previous layer", "Quantidade de modula\xE7\xE3o pela camada anterior", "Quantit\xE9 de modulation par la couche pr\xE9c\xE9dente", "Aurreko geruzaren modulazio-kopurua", "\u0412\u0435\u043B\u0438\u0447\u0438\u043D\u0430 \u043C\u043E\u0434\u0443\u043B\u044F\u0446\u0438\u0438 \u043F\u0440\u0435\u0434\u044B\u0434\u0443\u0449\u0438\u043C \u0441\u043B\u043E\u0435\u043C", "\u524D\u306E\u30EC\u30A4\u30E4\u30FC\u306B\u3088\u308B\u30E2\u30B8\u30E5\u30EC\u30FC\u30B7\u30E7\u30F3\u91CF", "\uC774\uC804 \uB808\uC774\uC5B4 \uBAA8\uB4C8\uB808\uC774\uC158 \uC591", "\u4E0A\u4E00\u5C42\u8C03\u5236\u91CF", "\u0E1B\u0E23\u0E34\u0E21\u0E32\u0E13\u0E21\u0E2D\u0E14\u0E39\u0E40\u0E25\u0E15\u0E08\u0E32\u0E01\u0E40\u0E25\u0E40\u0E22\u0E2D\u0E23\u0E4C\u0E01\u0E48\u0E2D\u0E19\u0E2B\u0E19\u0E49\u0E32"],
  Anillo: ["Ring", "Anel", "Anneau", "Eraztuna", "\u041A\u043E\u043B\u044C\u0446\u043E", "\u30EA\u30F3\u30B0", "\uB9C1", "\u73AF\u5F62", "\u0E23\u0E34\u0E07"],
  FM: ["FM", "FM", "FM", "FM", "\u0427\u041C", "FM", "FM", "\u8C03\u9891", "FM"],
  "Doblado de la fase": ["Phase bend", "Dobra da fase", "Courbure de phase", "Fasearen tolestea", "\u0418\u0437\u0433\u0438\u0431 \u0444\u0430\u0437\u044B", "\u30D5\u30A7\u30FC\u30BA\u30D9\u30F3\u30C9", "\uC704\uC0C1 \uBCA4\uB4DC", "\u76F8\u4F4D\u5F2F\u66F2", "\u0E01\u0E32\u0E23\u0E07\u0E2D\u0E40\u0E1F\u0E2A"],
  Doblado: ["Bend", "Dobra", "Courbure", "Tolestea", "\u0418\u0437\u0433\u0438\u0431", "\u30D9\u30F3\u30C9", "\uBCA4\uB4DC", "\u5F2F\u66F2", "\u0E07\u0E2D"],
  "Modulaci\xF3n entre capas": ["Layer modulation", "Modula\xE7\xE3o entre camadas", "Modulation entre couches", "Geruzen arteko modulazioa", "\u041C\u043E\u0434\u0443\u043B\u044F\u0446\u0438\u044F \u043C\u0435\u0436\u0434\u0443 \u0441\u043B\u043E\u044F\u043C\u0438", "\u30EC\u30A4\u30E4\u30FC\u9593\u30E2\u30B8\u30E5\u30EC\u30FC\u30B7\u30E7\u30F3", "\uB808\uC774\uC5B4 \uAC04 \uBAA8\uB4C8\uB808\uC774\uC158", "\u5C42\u95F4\u8C03\u5236", "\u0E21\u0E2D\u0E14\u0E39\u0E40\u0E25\u0E15\u0E23\u0E30\u0E2B\u0E27\u0E48\u0E32\u0E07\u0E40\u0E25\u0E40\u0E22\u0E2D\u0E23\u0E4C"],
  "Arrastrar las barras: el valor de cada paso \xB7 van al tempo y se usan como fuente \xABPasos\xBB en la matriz": [
    "Drag the bars: the value of each step \xB7 they follow the tempo and are used as the \u201CSteps\u201D source in the matrix",
    "Arrastar as barras: o valor de cada passo \xB7 seguem o andamento e usam-se como fonte \xABPassos\xBB na matriz",
    "Faire glisser les barres : la valeur de chaque pas \xB7 ils suivent le tempo et servent de source \xAB Pas \xBB dans la matrice",
    "Arrastatu barrak: urrats bakoitzaren balioa \xB7 tempoari jarraitzen diote eta \xABUrratsak\xBB iturri gisa erabiltzen dira matrizean",
    "\u041F\u0435\u0440\u0435\u0442\u0430\u0441\u043A\u0438\u0432\u0430\u0439\u0442\u0435 \u0441\u0442\u043E\u043B\u0431\u0438\u043A\u0438: \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435 \u043A\u0430\u0436\u0434\u043E\u0433\u043E \u0448\u0430\u0433\u0430 \xB7 \u043E\u043D\u0438 \u0438\u0434\u0443\u0442 \u043F\u043E \u0442\u0435\u043C\u043F\u0443 \u0438 \u0441\u043B\u0443\u0436\u0430\u0442 \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A\u043E\u043C \xAB\u0428\u0430\u0433\u0438\xBB \u0432 \u043C\u0430\u0442\u0440\u0438\u0446\u0435",
    "\u30D0\u30FC\u3092\u30C9\u30E9\u30C3\u30B0: \u5404\u30B9\u30C6\u30C3\u30D7\u306E\u5024 \xB7 \u30C6\u30F3\u30DD\u306B\u5408\u308F\u305B\u3066\u9032\u307F\u3001\u30DE\u30C8\u30EA\u30AF\u30B9\u3067\u300C\u30B9\u30C6\u30C3\u30D7\u300D\u30BD\u30FC\u30B9\u3068\u3057\u3066\u4F7F\u3044\u307E\u3059",
    "\uB9C9\uB300\uB97C \uB04C\uAE30: \uAC01 \uC2A4\uD15D\uC758 \uAC12 \xB7 \uD15C\uD3EC\uC5D0 \uB9DE\uCDB0 \uC9C4\uD589\uB418\uBA70 \uB9E4\uD2B8\uB9AD\uC2A4\uC5D0\uC11C \xAB\uC2A4\uD15D\xBB \uC18C\uC2A4\uB85C \uC4F0\uC785\uB2C8\uB2E4",
    "\u62D6\u52A8\u67F1\u6761\uFF1A\u6BCF\u4E00\u6B65\u7684\u503C \xB7 \u8DDF\u968F\u901F\u5EA6\uFF0C\u5728\u77E9\u9635\u4E2D\u7528\u4F5C\u201C\u6B65\u8FDB\u201D\u6E90",
    "\u0E25\u0E32\u0E01\u0E41\u0E17\u0E48\u0E07: \u0E04\u0E48\u0E32\u0E02\u0E2D\u0E07\u0E41\u0E15\u0E48\u0E25\u0E30\u0E2A\u0E40\u0E15\u0E47\u0E1B \xB7 \u0E40\u0E14\u0E34\u0E19\u0E15\u0E32\u0E21\u0E40\u0E17\u0E21\u0E42\u0E1B \u0E41\u0E25\u0E30\u0E43\u0E0A\u0E49\u0E40\u0E1B\u0E47\u0E19\u0E41\u0E2B\u0E25\u0E48\u0E07 \xAB\u0E2A\u0E40\u0E15\u0E47\u0E1B\xBB \u0E43\u0E19\u0E40\u0E21\u0E17\u0E23\u0E34\u0E01\u0E0B\u0E4C"
  ],
  "\xD3rgano cl\xE1sico": ["Classic organ", "\xD3rg\xE3o cl\xE1ssico", "Orgue classique", "Organo klasikoa", "\u041A\u043B\u0430\u0441\u0441\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u043E\u0440\u0433\u0430\u043D", "\u30AF\u30E9\u30B7\u30C3\u30AF\u30AA\u30EB\u30AC\u30F3", "\uD074\uB798\uC2DD \uC624\uB974\uAC04", "\u7ECF\u5178\u98CE\u7434", "\u0E2D\u0E2D\u0E23\u0E4C\u0E41\u0E01\u0E19\u0E04\u0E25\u0E32\u0E2A\u0E2A\u0E34\u0E01"],
  "Digital brillante": ["Bright digital", "Digital brilhante", "Num\xE9rique brillant", "Digital distiratsua", "\u042F\u0440\u043A\u0438\u0439 \u0446\u0438\u0444\u0440\u043E\u0432\u043E\u0439", "\u30D6\u30E9\u30A4\u30C8\u30C7\u30B8\u30BF\u30EB", "\uBC1D\uC740 \uB514\uC9C0\uD138", "\u660E\u4EAE\u6570\u7801", "\u0E14\u0E34\u0E08\u0E34\u0E17\u0E31\u0E25\u0E2A\u0E14\u0E43\u0E2A"],
  "Piano digital": ["Digital piano", "Piano digital", "Piano num\xE9rique", "Piano digitala", "\u0426\u0438\u0444\u0440\u043E\u0432\u043E\u0435 \u043F\u0438\u0430\u043D\u0438\u043D\u043E", "\u30C7\u30B8\u30BF\u30EB\u30D4\u30A2\u30CE", "\uB514\uC9C0\uD138 \uD53C\uC544\uB178", "\u6570\u7801\u94A2\u7434", "\u0E40\u0E1B\u0E35\u0E22\u0E42\u0E19\u0E14\u0E34\u0E08\u0E34\u0E17\u0E31\u0E25"],
  "Pasos de filtro": ["Filter steps", "Passos de filtro", "Pas de filtre", "Iragazki-urratsak", "\u0428\u0430\u0433\u0438 \u0444\u0438\u043B\u044C\u0442\u0440\u0430", "\u30D5\u30A3\u30EB\u30BF\u30FC\u30B9\u30C6\u30C3\u30D7", "\uD544\uD130 \uC2A4\uD15D", "\u6EE4\u6CE2\u5668\u6B65\u8FDB", "\u0E2A\u0E40\u0E15\u0E47\u0E1B\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C"],
  "Campana FM": ["FM bell", "Sino FM", "Cloche FM", "FM kanpaia", "\u0427\u041C-\u043A\u043E\u043B\u043E\u043A\u043E\u043B", "FM\u30D9\u30EB", "FM \uBCA8", "FM \u949F", "\u0E23\u0E30\u0E06\u0E31\u0E07 FM"],
  "Anillo met\xE1lico": ["Metallic ring", "Anel met\xE1lico", "Anneau m\xE9tallique", "Eraztun metalikoa", "\u041C\u0435\u0442\u0430\u043B\u043B\u0438\u0447\u0435\u0441\u043A\u043E\u0435 \u043A\u043E\u043B\u044C\u0446\u043E", "\u30E1\u30BF\u30EA\u30C3\u30AF\u30EA\u30F3\u30B0", "\uAE08\uC18D\uC131 \uB9C1", "\u91D1\u5C5E\u73AF", "\u0E23\u0E34\u0E07\u0E42\u0E25\u0E2B\u0E30"],
  "Solista ligado": ["Legato lead", "Solo legato", "Lead legato", "Bakarlari legatoa", "\u041B\u0435\u0433\u0430\u0442\u043E-\u043B\u0438\u0434", "\u30EC\u30AC\u30FC\u30C8\u30EA\u30FC\u30C9", "\uB808\uAC00\uD1A0 \uB9AC\uB4DC", "\u8FDE\u594F\u4E3B\u97F3", "\u0E25\u0E35\u0E14\u0E40\u0E25\u0E01\u0E32\u0E42\u0E15"],
  "Bajo deslizado": ["Gliding bass", "Baixo deslizante", "Basse glissante", "Baxu irristakorra", "\u0421\u043A\u043E\u043B\u044C\u0437\u044F\u0449\u0438\u0439 \u0431\u0430\u0441", "\u30B0\u30E9\u30A4\u30C9\u30D9\u30FC\u30B9", "\uAE00\uB77C\uC774\uB4DC \uBCA0\uC774\uC2A4", "\u6ED1\u97F3\u8D1D\u65AF", "\u0E40\u0E1A\u0E2A\u0E44\u0E16\u0E25"],
  // --- dos filtros y formante en Wirwir (2026-11-30)
  "Filtro 2": ["Filter 2", "Filtro 2", "Filtre 2", "2. iragazkia", "\u0424\u0438\u043B\u044C\u0442\u0440 2", "\u30D5\u30A3\u30EB\u30BF\u30FC2", "\uD544\uD130 2", "\u6EE4\u6CE2\u5668 2", "\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C 2"],
  "Tipo del filtro 2": ["Filter 2 type", "Tipo do filtro 2", "Type du filtre 2", "2. iragazkiaren mota", "\u0422\u0438\u043F \u0444\u0438\u043B\u044C\u0442\u0440\u0430 2", "\u30D5\u30A3\u30EB\u30BF\u30FC2\u306E\u7A2E\u985E", "\uD544\uD130 2 \uC720\uD615", "\u6EE4\u6CE2\u5668 2 \u7C7B\u578B", "\u0E1B\u0E23\u0E30\u0E40\u0E20\u0E17\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C 2"],
  "Conexi\xF3n del filtro 2": ["Filter 2 routing", "Liga\xE7\xE3o do filtro 2", "Branchement du filtre 2", "2. iragazkiaren konexioa", "\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u0438\u0435 \u0444\u0438\u043B\u044C\u0442\u0440\u0430 2", "\u30D5\u30A3\u30EB\u30BF\u30FC2\u306E\u63A5\u7D9A", "\uD544\uD130 2 \uC5F0\uACB0", "\u6EE4\u6CE2\u5668 2 \u8FDE\u63A5", "\u0E01\u0E32\u0E23\u0E15\u0E48\u0E2D\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C 2"],
  Conexi\u00F3n: ["Routing", "Liga\xE7\xE3o", "Branchement", "Konexioa", "\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u0438\u0435", "\u63A5\u7D9A", "\uC5F0\uACB0", "\u8FDE\u63A5", "\u0E01\u0E32\u0E23\u0E15\u0E48\u0E2D"],
  Serie: ["Series", "S\xE9rie", "S\xE9rie", "Seriean", "\u041F\u043E\u0441\u043B\u0435\u0434\u043E\u0432\u0430\u0442\u0435\u043B\u044C\u043D\u043E", "\u76F4\u5217", "\uC9C1\uB82C", "\u4E32\u8054", "\u0E2D\u0E19\u0E38\u0E01\u0E23\u0E21"],
  Paralelo: ["Parallel", "Paralelo", "Parall\xE8le", "Paraleloan", "\u041F\u0430\u0440\u0430\u043B\u043B\u0435\u043B\u044C\u043D\u043E", "\u4E26\u5217", "\uBCD1\uB82C", "\u5E76\u8054", "\u0E02\u0E19\u0E32\u0E19"],
  "Corte del filtro 2": ["Filter 2 cutoff", "Corte do filtro 2", "Coupure du filtre 2", "2. iragazkiaren ebakia", "\u0421\u0440\u0435\u0437 \u0444\u0438\u043B\u044C\u0442\u0440\u0430 2", "\u30D5\u30A3\u30EB\u30BF\u30FC2\u306E\u30AB\u30C3\u30C8\u30AA\u30D5", "\uD544\uD130 2 \uCEF7\uC624\uD504", "\u6EE4\u6CE2\u5668 2 \u622A\u6B62", "\u0E08\u0E38\u0E14\u0E15\u0E31\u0E14\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C 2"],
  "Resonancia del filtro 2": ["Filter 2 resonance", "Resson\xE2ncia do filtro 2", "R\xE9sonance du filtre 2", "2. iragazkiaren erresonantzia", "\u0420\u0435\u0437\u043E\u043D\u0430\u043D\u0441 \u0444\u0438\u043B\u044C\u0442\u0440\u0430 2", "\u30D5\u30A3\u30EB\u30BF\u30FC2\u306E\u30EC\u30BE\u30CA\u30F3\u30B9", "\uD544\uD130 2 \uB808\uC870\uB10C\uC2A4", "\u6EE4\u6CE2\u5668 2 \u5171\u632F", "\u0E40\u0E23\u0E42\u0E0B\u0E41\u0E19\u0E19\u0E0B\u0E4C\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C 2"],
  "Intensidad del filtro 2": ["Filter 2 amount", "Intensidade do filtro 2", "Intensit\xE9 du filtre 2", "2. iragazkiaren intentsitatea", "\u0413\u043B\u0443\u0431\u0438\u043D\u0430 \u0444\u0438\u043B\u044C\u0442\u0440\u0430 2", "\u30D5\u30A3\u30EB\u30BF\u30FC2\u306E\u5F37\u3055", "\uD544\uD130 2 \uAC15\uB3C4", "\u6EE4\u6CE2\u5668 2 \u5F3A\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E41\u0E23\u0E07\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C 2"],
  "Mezcla del filtro 2": ["Filter 2 mix", "Mistura do filtro 2", "M\xE9lange du filtre 2", "2. iragazkiaren nahasketa", "\u041C\u0438\u043A\u0441 \u0444\u0438\u043B\u044C\u0442\u0440\u0430 2", "\u30D5\u30A3\u30EB\u30BF\u30FC2\u306E\u30DF\u30C3\u30AF\u30B9", "\uD544\uD130 2 \uBBF9\uC2A4", "\u6EE4\u6CE2\u5668 2 \u6DF7\u5408", "\u0E21\u0E34\u0E01\u0E0B\u0E4C\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C 2"],
  Formante: ["Formant", "Formante", "Formant", "Formantea", "\u0424\u043E\u0440\u043C\u0430\u043D\u0442", "\u30D5\u30A9\u30EB\u30DE\u30F3\u30C8", "\uD3EC\uBA3C\uD2B8", "\u5171\u632F\u5CF0", "\u0E1F\u0E2D\u0E23\u0E4C\u0E41\u0E21\u0E19\u0E15\u0E4C"],
  "Doble filtro": ["Double filter", "Filtro duplo", "Double filtre", "Iragazki bikoitza", "\u0414\u0432\u043E\u0439\u043D\u043E\u0439 \u0444\u0438\u043B\u044C\u0442\u0440", "\u30C0\u30D6\u30EB\u30D5\u30A3\u30EB\u30BF\u30FC", "\uB354\uBE14 \uD544\uD130", "\u53CC\u6EE4\u6CE2\u5668", "\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E04\u0E39\u0E48"],
  "Dos bandas": ["Two bands", "Duas bandas", "Deux bandes", "Bi banda", "\u0414\u0432\u0435 \u043F\u043E\u043B\u043E\u0441\u044B", "2\u3064\u306E\u30D0\u30F3\u30C9", "\uB450 \uBC34\uB4DC", "\u53CC\u9891\u5E26", "\u0E2A\u0E2D\u0E07\u0E41\u0E1A\u0E19\u0E14\u0E4C"],
  "Formante que barre": ["Sweeping formant", "Formante que varre", "Formant qui balaie", "Ekortzen duen formantea", "\u0421\u043A\u043E\u043B\u044C\u0437\u044F\u0449\u0438\u0439 \u0444\u043E\u0440\u043C\u0430\u043D\u0442", "\u30B9\u30A4\u30FC\u30D7\u3059\u308B\u30D5\u30A9\u30EB\u30DE\u30F3\u30C8", "\uC2A4\uC715 \uD3EC\uBA3C\uD2B8", "\u626B\u52A8\u5171\u632F\u5CF0", "\u0E1F\u0E2D\u0E23\u0E4C\u0E41\u0E21\u0E19\u0E15\u0E4C\u0E17\u0E35\u0E48\u0E01\u0E27\u0E32\u0E14"],
  // --- el filtro Morph de Wirwir (2026-11-30)
  Morph: ["Morph", "Morph", "Morph", "Morph", "\u041C\u043E\u0440\u0444\u0438\u043D\u0433", "\u30E2\u30FC\u30D5", "\uBAA8\uD504", "\u53D8\u5F62", "\u0E21\u0E2D\u0E23\u0E4C\u0E1F"],
  "Cubo del filtro": ["Filter cube", "Cubo do filtro", "Cube du filtre", "Iragazkiaren kuboa", "\u041A\u0443\u0431 \u0444\u0438\u043B\u044C\u0442\u0440\u0430", "\u30D5\u30A3\u30EB\u30BF\u30FC\u306E\u30AD\u30E5\u30FC\u30D6", "\uD544\uD130 \uD050\uBE0C", "\u6EE4\u6CE2\u5668\u7ACB\u65B9", "\u0E04\u0E34\u0E27\u0E1A\u0E4C\u0E02\u0E2D\u0E07\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C"],
  Cubo: ["Cube", "Cubo", "Cube", "Kuboa", "\u041A\u0443\u0431", "\u30AD\u30E5\u30FC\u30D6", "\uD050\uBE0C", "\u7ACB\u65B9", "\u0E04\u0E34\u0E27\u0E1A\u0E4C"],
  "Morph del filtro": ["Filter morph", "Morph do filtro", "Morph du filtre", "Iragazkiaren morph-a", "\u041C\u043E\u0440\u0444\u0438\u043D\u0433 \u0444\u0438\u043B\u044C\u0442\u0440\u0430", "\u30D5\u30A3\u30EB\u30BF\u30FC\u306E\u30E2\u30FC\u30D5", "\uD544\uD130 \uBAA8\uD504", "\u6EE4\u6CE2\u5668\u53D8\u5F62", "\u0E21\u0E2D\u0E23\u0E4C\u0E1F\u0E02\u0E2D\u0E07\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C"],
  "Transformaci\xF3n del filtro": ["Filter transform", "Transforma\xE7\xE3o do filtro", "Transformation du filtre", "Iragazkiaren eraldaketa", "\u0422\u0440\u0430\u043D\u0441\u0444\u043E\u0440\u043C\u0430\u0446\u0438\u044F \u0444\u0438\u043B\u044C\u0442\u0440\u0430", "\u30D5\u30A3\u30EB\u30BF\u30FC\u306E\u30C8\u30E9\u30F3\u30B9\u30D5\u30A9\u30FC\u30E0", "\uD544\uD130 \uBCC0\uD615", "\u6EE4\u6CE2\u5668\u53D8\u6362", "\u0E01\u0E32\u0E23\u0E41\u0E1B\u0E25\u0E07\u0E02\u0E2D\u0E07\u0E1F\u0E34\u0E25\u0E40\u0E15\u0E2D\u0E23\u0E4C"],
  Transformaci\u00F3n: ["Transform", "Transforma\xE7\xE3o", "Transformation", "Eraldaketa", "\u0422\u0440\u0430\u043D\u0441\u0444\u043E\u0440\u043C\u0430\u0446\u0438\u044F", "\u30C8\u30E9\u30F3\u30B9\u30D5\u30A9\u30FC\u30E0", "\uBCC0\uD615", "\u53D8\u6362", "\u0E01\u0E32\u0E23\u0E41\u0E1B\u0E25\u0E07"],
  Vocales: ["Vowels", "Vogais", "Voyelles", "Bokalak", "\u0413\u043B\u0430\u0441\u043D\u044B\u0435", "\u6BCD\u97F3", "\uBAA8\uC74C", "\u5143\u97F3", "\u0E2A\u0E23\u0E30"],
  "Bajos a banda": ["Low to band", "Graves a banda", "Graves vers bande", "Baxuak bandara", "\u041D\u0438\u0437\u043A\u0438\u0435 \u0432 \u043F\u043E\u043B\u043E\u0441\u0443", "\u30ED\u30FC\u304B\u3089\u30D0\u30F3\u30C9\u3078", "\uB85C\uC6B0\uC5D0\uC11C \uBC34\uB4DC\uB85C", "\u4F4E\u901A\u5230\u5E26\u901A", "\u0E08\u0E32\u0E01\u0E42\u0E25\u0E27\u0E4C\u0E40\u0E1B\u0E47\u0E19\u0E41\u0E1A\u0E19\u0E14\u0E4C"],
  Peine: ["Comb", "Pente", "Peigne", "Orrazia", "\u0413\u0440\u0435\u0431\u0451\u043D\u043A\u0430", "\u30B3\u30FC\u30E0", "\uCF64", "\u68B3\u72B6", "\u0E2B\u0E27\u0E35"],
  Fase: ["Phase", "Fase", "Phase", "Fasea", "\u0424\u0430\u0437\u0430", "\u30D5\u30A7\u30FC\u30BA", "\uC704\uC0C1", "\u76F8\u4F4D", "\u0E40\u0E1F\u0E2A"],
  Metal: ["Metal", "Metal", "M\xE9tal", "Metala", "\u041C\u0435\u0442\u0430\u043B\u043B", "\u30E1\u30BF\u30EB", "\uAE08\uC18D", "\u91D1\u5C5E", "\u0E42\u0E25\u0E2B\u0E30"],
  Tel\u00E9fono: ["Telephone", "Telefone", "T\xE9l\xE9phone", "Telefonoa", "\u0422\u0435\u043B\u0435\u0444\u043E\u043D", "\u96FB\u8A71", "\uC804\uD654", "\u7535\u8BDD", "\u0E42\u0E17\u0E23\u0E28\u0E31\u0E1E\u0E17\u0E4C"],
  "Sierra que habla": ["Talking saw", "Serra que fala", "Scie qui parle", "Hitz egiten duen zerra", "\u0413\u043E\u0432\u043E\u0440\u044F\u0449\u0430\u044F \u043F\u0438\u043B\u0430", "\u3057\u3083\u3079\u308B\u30CE\u30B3\u30AE\u30EA\u6CE2", "\uB9D0\uD558\uB294 \uD1B1\uB2C8\uD30C", "\u4F1A\u8BF4\u8BDD\u7684\u952F\u9F7F\u6CE2", "\u0E04\u0E25\u0E37\u0E48\u0E19\u0E1F\u0E31\u0E19\u0E40\u0E25\u0E37\u0E48\u0E2D\u0E22\u0E1E\u0E39\u0E14\u0E44\u0E14\u0E49"],
  Vocal: ["Vowel", "Vogal", "Voyelle", "Bokala", "\u0413\u043B\u0430\u0441\u043D\u0430\u044F", "\u6BCD\u97F3", "\uBAA8\uC74C", "\u5143\u97F3", "\u0E2A\u0E23\u0E30"],
  // --- las macros de Wirwir (2026-11-30)
  Macros: ["Macros", "Macros", "Macros", "Makroak", "\u041C\u0430\u043A\u0440\u043E\u0441\u044B", "\u30DE\u30AF\u30ED", "\uB9E4\uD06C\uB85C", "\u5B8F", "\u0E21\u0E32\u0E42\u0E04\u0E23"],
  "Macro 1": ["Macro 1", "Macro 1", "Macro 1", "1. makroa", "\u041C\u0430\u043A\u0440\u043E\u0441 1", "\u30DE\u30AF\u30ED1", "\uB9E4\uD06C\uB85C 1", "\u5B8F 1", "\u0E21\u0E32\u0E42\u0E04\u0E23 1"],
  "Macro 2": ["Macro 2", "Macro 2", "Macro 2", "2. makroa", "\u041C\u0430\u043A\u0440\u043E\u0441 2", "\u30DE\u30AF\u30ED2", "\uB9E4\uD06C\uB85C 2", "\u5B8F 2", "\u0E21\u0E32\u0E42\u0E04\u0E23 2"],
  "Macro 3": ["Macro 3", "Macro 3", "Macro 3", "3. makroa", "\u041C\u0430\u043A\u0440\u043E\u0441 3", "\u30DE\u30AF\u30ED3", "\uB9E4\uD06C\uB85C 3", "\u5B8F 3", "\u0E21\u0E32\u0E42\u0E04\u0E23 3"],
  "Macro 4": ["Macro 4", "Macro 4", "Macro 4", "4. makroa", "\u041C\u0430\u043A\u0440\u043E\u0441 4", "\u30DE\u30AF\u30ED4", "\uB9E4\uD06C\uB85C 4", "\u5B8F 4", "\u0E21\u0E32\u0E42\u0E04\u0E23 4"],
  Brillo: ["Brightness", "Brilho", "Brillance", "Distira", "\u042F\u0440\u043A\u043E\u0441\u0442\u044C", "\u30D6\u30E9\u30A4\u30C8\u30CD\u30B9", "\uBC1D\uAE30", "\u4EAE\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E2A\u0E27\u0E48\u0E32\u0E07"],
  "Las macros no mueven nada solas: se eligen como fuente en las rutas, y una misma macro puede ir a varias": [
    "Macros move nothing on their own: choose them as a source in the routes, and one macro can feed several",
    "As macros n\xE3o movem nada sozinhas: escolhem-se como fonte nas rotas, e uma mesma macro pode ir a v\xE1rias",
    "Les macros ne bougent rien seules : on les choisit comme source dans les routes, et une m\xEAme macro peut aller \xE0 plusieurs",
    "Makroek ez dute ezer mugitzen bakarrik: bideetan iturri gisa aukeratzen dira, eta makro bera hainbatetara joan daiteke",
    "\u041C\u0430\u043A\u0440\u043E\u0441\u044B \u0441\u0430\u043C\u0438 \u043D\u0438\u0447\u0435\u0433\u043E \u043D\u0435 \u0434\u0432\u0438\u0433\u0430\u044E\u0442: \u0438\u0445 \u0432\u044B\u0431\u0438\u0440\u0430\u044E\u0442 \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A\u043E\u043C \u0432 \u043C\u0430\u0440\u0448\u0440\u0443\u0442\u0430\u0445, \u0438 \u043E\u0434\u0438\u043D \u043C\u0430\u043A\u0440\u043E\u0441 \u043C\u043E\u0436\u0435\u0442 \u0438\u0434\u0442\u0438 \u0432 \u043D\u0435\u0441\u043A\u043E\u043B\u044C\u043A\u043E",
    "\u30DE\u30AF\u30ED\u5358\u72EC\u3067\u306F\u4F55\u3082\u52D5\u304D\u307E\u305B\u3093\u3002\u30EB\u30FC\u30C8\u306E\u30BD\u30FC\u30B9\u3068\u3057\u3066\u9078\u3073\u30011\u3064\u306E\u30DE\u30AF\u30ED\u3092\u8907\u6570\u306E\u30EB\u30FC\u30C8\u306B\u4F7F\u3048\u307E\u3059",
    "\uB9E4\uD06C\uB85C\uB294 \uD63C\uC790\uC11C\uB294 \uC544\uBB34\uAC83\uB3C4 \uC6C0\uC9C1\uC774\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4. \uACBD\uB85C\uC758 \uC18C\uC2A4\uB85C \uACE0\uB974\uBA70, \uB9E4\uD06C\uB85C \uD558\uB098\uB97C \uC5EC\uB7EC \uACBD\uB85C\uC5D0 \uC4F8 \uC218 \uC788\uC2B5\uB2C8\uB2E4",
    "\u5B8F\u672C\u8EAB\u4E0D\u63A7\u5236\u4EFB\u4F55\u4E1C\u897F\uFF1A\u5728\u8DEF\u7531\u4E2D\u628A\u5B83\u9009\u4F5C\u6E90\uFF0C\u4E00\u4E2A\u5B8F\u53EF\u4EE5\u63A5\u5230\u591A\u6761\u8DEF\u7531",
    "\u0E21\u0E32\u0E42\u0E04\u0E23\u0E44\u0E21\u0E48\u0E02\u0E22\u0E31\u0E1A\u0E2D\u0E30\u0E44\u0E23\u0E14\u0E49\u0E27\u0E22\u0E15\u0E31\u0E27\u0E40\u0E2D\u0E07 \u0E40\u0E25\u0E37\u0E2D\u0E01\u0E43\u0E0A\u0E49\u0E40\u0E1B\u0E47\u0E19\u0E41\u0E2B\u0E25\u0E48\u0E07\u0E43\u0E19\u0E40\u0E2A\u0E49\u0E19\u0E17\u0E32\u0E07 \u0E41\u0E25\u0E30\u0E21\u0E32\u0E42\u0E04\u0E23\u0E40\u0E14\u0E35\u0E22\u0E27\u0E2A\u0E48\u0E07\u0E44\u0E1B\u0E44\u0E14\u0E49\u0E2B\u0E25\u0E32\u0E22\u0E40\u0E2A\u0E49\u0E19\u0E17\u0E32\u0E07"
  ],
  "Pulso vivo": ["Living pulse", "Pulso vivo", "Pouls vivant", "Pultsu bizia", "\u0416\u0438\u0432\u043E\u0439 \u0438\u043C\u043F\u0443\u043B\u044C\u0441", "\u30EA\u30D3\u30F3\u30B0\u30D1\u30EB\u30B9", "\uC0B4\uC544\uC788\uB294 \uD384\uC2A4", "\u6D3B\u8109\u51B2", "\u0E1E\u0E31\u0E25\u0E2A\u0E4C\u0E21\u0E35\u0E0A\u0E35\u0E27\u0E34\u0E15"],
  "Paseo de ondas": ["Wave walk", "Passeio de ondas", "Balade d\u2019ondes", "Uhin-ibilaldia", "\u041F\u0440\u043E\u0433\u0443\u043B\u043A\u0430 \u043F\u043E \u0432\u043E\u043B\u043D\u0430\u043C", "\u30A6\u30A7\u30FC\u30D6\u30A6\u30A9\u30FC\u30AF", "\uC6E8\uC774\uBE0C \uC6CC\uD06C", "\u6CE2\u5F62\u6F2B\u6B65", "\u0E40\u0E14\u0E34\u0E19\u0E04\u0E25\u0E37\u0E48\u0E19"],
  Guata: ["Belly", "Barriga", "Bedaine", "Sabela", "\u041F\u0443\u0437\u043E", "\u304A\u306A\u304B", "\uBC30", "\u809A\u5B50", "\u0E1E\u0E38\u0E07"],
  "Arrastrar las barras: cu\xE1nto suena cada arm\xF3nico \xB7 dibujar sobre la onda: su forma": [
    "Drag the bars: how loud each harmonic is \xB7 draw on the wave: its shape",
    "Arrastar as barras: quanto soa cada harm\xF4nico \xB7 desenhar sobre a onda: sua forma",
    "Glisser les barres : le niveau de chaque harmonique \xB7 dessiner sur l\u2019onde : sa forme",
    "Arrastatu barrak: harmoniko bakoitzaren maila \xB7 marraztu uhinaren gainean: haren forma",
    "\u0422\u044F\u043D\u0438\u0442\u0435 \u0441\u0442\u043E\u043B\u0431\u0438\u043A\u0438: \u0433\u0440\u043E\u043C\u043A\u043E\u0441\u0442\u044C \u043A\u0430\u0436\u0434\u043E\u0439 \u0433\u0430\u0440\u043C\u043E\u043D\u0438\u043A\u0438 \xB7 \u0440\u0438\u0441\u0443\u0439\u0442\u0435 \u043F\u043E \u0432\u043E\u043B\u043D\u0435: \u0435\u0451 \u0444\u043E\u0440\u043C\u0430",
    "\u30D0\u30FC\u3092\u30C9\u30E9\u30C3\u30B0: \u5404\u500D\u97F3\u306E\u5927\u304D\u3055 \xB7 \u6CE2\u5F62\u306E\u4E0A\u306B\u63CF\u304F: \u6CE2\u306E\u5F62",
    "\uB9C9\uB300\uB97C \uB04C\uAE30: \uAC01 \uBC30\uC74C\uC758 \uD06C\uAE30 \xB7 \uD30C\uD615 \uC704\uC5D0 \uADF8\uB9AC\uAE30: \uD30C\uD615\uC758 \uBAA8\uC591",
    "\u62D6\u52A8\u67F1\u6761\uFF1A\u6BCF\u4E2A\u8C10\u6CE2\u7684\u5F3A\u5EA6 \xB7 \u5728\u6CE2\u5F62\u4E0A\u7ED8\u5236\uFF1A\u6CE2\u5F62\u7684\u5F62\u72B6",
    "\u0E25\u0E32\u0E01\u0E41\u0E17\u0E48\u0E07: \u0E04\u0E27\u0E32\u0E21\u0E14\u0E31\u0E07\u0E02\u0E2D\u0E07\u0E41\u0E15\u0E48\u0E25\u0E30\u0E2E\u0E32\u0E23\u0E4C\u0E21\u0E2D\u0E19\u0E34\u0E01 \xB7 \u0E27\u0E32\u0E14\u0E1A\u0E19\u0E04\u0E25\u0E37\u0E48\u0E19: \u0E23\u0E39\u0E1B\u0E23\u0E48\u0E32\u0E07\u0E02\u0E2D\u0E07\u0E04\u0E25\u0E37\u0E48\u0E19"
  ],
  Preset: ["Preset", "Predefini\xE7\xE3o", "Pr\xE9r\xE9glage", "Aurrezarpena", "\u041F\u0440\u0435\u0441\u0435\u0442", "\u30D7\u30EA\u30BB\u30C3\u30C8", "\uD504\uB9AC\uC14B", "\u9884\u8BBE", "\u0E1E\u0E23\u0E35\u0E40\u0E0B\u0E47\u0E15"],
  "Nombre del preset": ["Preset name", "Nome da predefini\xE7\xE3o", "Nom du pr\xE9r\xE9glage", "Aurrezarpenaren izena", "\u0418\u043C\u044F \u043F\u0440\u0435\u0441\u0435\u0442\u0430", "\u30D7\u30EA\u30BB\u30C3\u30C8\u540D", "\uD504\uB9AC\uC14B \uC774\uB984", "\u9884\u8BBE\u540D\u79F0", "\u0E0A\u0E37\u0E48\u0E2D\u0E1E\u0E23\u0E35\u0E40\u0E0B\u0E47\u0E15"],
  "De f\xE1brica": ["Factory", "De f\xE1brica", "D\u2019usine", "Fabrikakoak", "\u0417\u0430\u0432\u043E\u0434\u0441\u043A\u0438\u0435", "\u30D5\u30A1\u30AF\u30C8\u30EA\u30FC", "\uAE30\uBCF8 \uC81C\uACF5", "\u51FA\u5382", "\u0E08\u0E32\u0E01\u0E42\u0E23\u0E07\u0E07\u0E32\u0E19"],
  Borrar: ["Delete", "Apagar", "Supprimer", "Ezabatu", "\u0423\u0434\u0430\u043B\u0438\u0442\u044C", "\u524A\u9664", "\uC0AD\uC81C", "\u5220\u9664", "\u0E25\u0E1A"],
  "Bajar archivo": ["Download file", "Baixar arquivo", "T\xE9l\xE9charger le fichier", "Deskargatu fitxategia", "\u0421\u043A\u0430\u0447\u0430\u0442\u044C \u0444\u0430\u0439\u043B", "\u30D5\u30A1\u30A4\u30EB\u3092\u30C0\u30A6\u30F3\u30ED\u30FC\u30C9", "\uD30C\uC77C \uB0B4\uB824\uBC1B\uAE30", "\u4E0B\u8F7D\u6587\u4EF6", "\u0E14\u0E32\u0E27\u0E19\u0E4C\u0E42\u0E2B\u0E25\u0E14\u0E44\u0E1F\u0E25\u0E4C"],
  "Subir archivo": ["Upload file", "Enviar arquivo", "Importer un fichier", "Igo fitxategia", "\u0417\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044C \u0444\u0430\u0439\u043B", "\u30D5\u30A1\u30A4\u30EB\u3092\u8AAD\u307F\u8FBC\u3080", "\uD30C\uC77C \uC62C\uB9AC\uAE30", "\u4E0A\u4F20\u6587\u4EF6", "\u0E2D\u0E31\u0E1B\u0E42\u0E2B\u0E25\u0E14\u0E44\u0E1F\u0E25\u0E4C"],
  "En la caja": ["In the drum machine", "Na caixa de ritmos", "Dans la bo\xEEte \xE0 rythmes", "Kutxan", "\u0412 \u0434\u0440\u0430\u043C-\u043C\u0430\u0448\u0438\u043D\u0435", "\u30EA\u30BA\u30E0\u30DC\u30C3\u30AF\u30B9\u5185", "\uB4DC\uB7FC \uBA38\uC2E0\uC5D0", "\u5728\u9F13\u673A\u91CC", "\u0E43\u0E19\u0E01\u0E25\u0E48\u0E2D\u0E07\u0E08\u0E31\u0E07\u0E2B\u0E27\u0E30"],
  Guardar: ["Save", "Salvar", "Enregistrer", "Gorde", "\u0421\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C", "\u4FDD\u5B58", "\uC800\uC7A5", "\u4FDD\u5B58", "\u0E1A\u0E31\u0E19\u0E17\u0E36\u0E01"],
  Bajar: ["Download", "Baixar", "T\xE9l\xE9charger", "Deskargatu", "\u0421\u043A\u0430\u0447\u0430\u0442\u044C", "\u30C0\u30A6\u30F3\u30ED\u30FC\u30C9", "\uB0B4\uB824\uBC1B\uAE30", "\u4E0B\u8F7D", "\u0E14\u0E32\u0E27\u0E19\u0E4C\u0E42\u0E2B\u0E25\u0E14"],
  Subir: ["Upload", "Enviar", "Importer", "Igo", "\u0417\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044C", "\u8AAD\u307F\u8FBC\u3080", "\uC62C\uB9AC\uAE30", "\u4E0A\u4F20", "\u0E2D\u0E31\u0E1B\u0E42\u0E2B\u0E25\u0E14"],
  "Clic en el teclado: elegir la zona": ["Click the keyboard: choose the zone", "Clique no teclado: escolher a zona", "Clic sur le clavier : choisir la zone", "Klik teklatuan: aukeratu eremua", "\u0429\u0435\u043B\u0447\u043E\u043A \u043F\u043E \u043A\u043B\u0430\u0432\u0438\u0430\u0442\u0443\u0440\u0435: \u0432\u044B\u0431\u0440\u0430\u0442\u044C \u0437\u043E\u043D\u0443", "\u9375\u76E4\u3092\u30AF\u30EA\u30C3\u30AF\uFF1A\u30BE\u30FC\u30F3\u3092\u9078\u3076", "\uAC74\uBC18 \uD074\uB9AD: \uC874 \uC120\uD0DD", "\u70B9\u51FB\u952E\u76D8\uFF1A\u9009\u62E9\u533A\u57DF", "\u0E04\u0E25\u0E34\u0E01\u0E17\u0E35\u0E48\u0E04\u0E35\u0E22\u0E4C\u0E1A\u0E2D\u0E23\u0E4C\u0E14: \u0E40\u0E25\u0E37\u0E2D\u0E01\u0E42\u0E0B\u0E19"],
  "Arrastrar las marcas: d\xF3nde parte, el loop y el fin": ["Drag the markers: start, loop and end", "Arrastar as marcas: in\xEDcio, loop e fim", "Faire glisser les rep\xE8res : d\xE9but, boucle et fin", "Arrastatu markak: hasiera, begizta eta amaiera", "\u041F\u0435\u0440\u0435\u0442\u0430\u0441\u043A\u0438\u0432\u0430\u0442\u044C \u043C\u0435\u0442\u043A\u0438: \u043D\u0430\u0447\u0430\u043B\u043E, \u043F\u0435\u0442\u043B\u044F \u0438 \u043A\u043E\u043D\u0435\u0446", "\u30DE\u30FC\u30AB\u30FC\u3092\u30C9\u30E9\u30C3\u30B0\uFF1A\u958B\u59CB\u3001\u30EB\u30FC\u30D7\u3001\u7D42\u4E86", "\uB9C8\uCEE4 \uB04C\uAE30: \uC2DC\uC791, \uB8E8\uD504, \uB05D", "\u62D6\u52A8\u6807\u8BB0\uFF1A\u5F00\u59CB\u3001\u5FAA\u73AF\u548C\u7ED3\u675F", "\u0E25\u0E32\u0E01\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E2B\u0E21\u0E32\u0E22: \u0E08\u0E38\u0E14\u0E40\u0E23\u0E34\u0E48\u0E21 \u0E25\u0E39\u0E1B \u0E41\u0E25\u0E30\u0E08\u0E38\u0E14\u0E08\u0E1A"],
  "Guardar en la caja": ["Save in the drum machine", "Salvar na caixa", "Enregistrer dans la bo\xEEte", "Gorde kutxan", "\u0421\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u0432 \u0434\u0440\u0430\u043C-\u043C\u0430\u0448\u0438\u043D\u0435", "\u30EA\u30BA\u30E0\u30DC\u30C3\u30AF\u30B9\u306B\u4FDD\u5B58", "\uB4DC\uB7FC \uBA38\uC2E0\uC5D0 \uC800\uC7A5", "\u5B58\u5230\u9F13\u673A", "\u0E1A\u0E31\u0E19\u0E17\u0E36\u0E01\u0E43\u0E19\u0E01\u0E25\u0E48\u0E2D\u0E07\u0E08\u0E31\u0E07\u0E2B\u0E27\u0E30"],
  "Guardado en la caja": ["Saved in the drum machine", "Salvo na caixa", "Enregistr\xE9 dans la bo\xEEte", "Kutxan gordeta", "\u0421\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u043E \u0432 \u0434\u0440\u0430\u043C-\u043C\u0430\u0448\u0438\u043D\u0435", "\u30EA\u30BA\u30E0\u30DC\u30C3\u30AF\u30B9\u306B\u4FDD\u5B58\u3057\u307E\u3057\u305F", "\uB4DC\uB7FC \uBA38\uC2E0\uC5D0 \uC800\uC7A5\uB428", "\u5DF2\u5B58\u5230\u9F13\u673A", "\u0E1A\u0E31\u0E19\u0E17\u0E36\u0E01\u0E43\u0E19\u0E01\u0E25\u0E48\u0E2D\u0E07\u0E08\u0E31\u0E07\u0E2B\u0E27\u0E30\u0E41\u0E25\u0E49\u0E27"],
  "No se pudo guardar en la caja": ["Could not save in the drum machine", "N\xE3o foi poss\xEDvel salvar na caixa", "Impossible d\u2019enregistrer dans la bo\xEEte", "Ezin izan da kutxan gorde", "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u0432 \u0434\u0440\u0430\u043C-\u043C\u0430\u0448\u0438\u043D\u0435", "\u30EA\u30BA\u30E0\u30DC\u30C3\u30AF\u30B9\u306B\u4FDD\u5B58\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F", "\uB4DC\uB7FC \uBA38\uC2E0\uC5D0 \uC800\uC7A5\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4", "\u65E0\u6CD5\u5B58\u5230\u9F13\u673A", "\u0E1A\u0E31\u0E19\u0E17\u0E36\u0E01\u0E43\u0E19\u0E01\u0E25\u0E48\u0E2D\u0E07\u0E08\u0E31\u0E07\u0E2B\u0E27\u0E30\u0E44\u0E21\u0E48\u0E44\u0E14\u0E49"],
  "Falta el nombre del preset": ["The preset needs a name", "Falta o nome da predefini\xE7\xE3o", "Il manque le nom du pr\xE9r\xE9glage", "Aurrezarpenaren izena falta da", "\u041D\u0443\u0436\u043D\u043E \u0438\u043C\u044F \u043F\u0440\u0435\u0441\u0435\u0442\u0430", "\u30D7\u30EA\u30BB\u30C3\u30C8\u540D\u304C\u3042\u308A\u307E\u305B\u3093", "\uD504\uB9AC\uC14B \uC774\uB984\uC774 \uC5C6\uC2B5\uB2C8\uB2E4", "\u7F3A\u5C11\u9884\u8BBE\u540D\u79F0", "\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E21\u0E35\u0E0A\u0E37\u0E48\u0E2D\u0E1E\u0E23\u0E35\u0E40\u0E0B\u0E47\u0E15"],
  "Ese archivo no es un preset de Wirwir": ["That file is not a Wirwir preset", "Esse arquivo n\xE3o \xE9 uma predefini\xE7\xE3o do Wirwir", "Ce fichier n\u2019est pas un pr\xE9r\xE9glage de Wirwir", "Fitxategi hori ez da Wirwirren aurrezarpen bat", "\u042D\u0442\u043E\u0442 \u0444\u0430\u0439\u043B \u043D\u0435 \u043F\u0440\u0435\u0441\u0435\u0442 Wirwir", "\u3053\u306E\u30D5\u30A1\u30A4\u30EB\u306FWirwir\u306E\u30D7\u30EA\u30BB\u30C3\u30C8\u3067\u306F\u3042\u308A\u307E\u305B\u3093", "\uC774 \uD30C\uC77C\uC740 Wirwir \uD504\uB9AC\uC14B\uC774 \uC544\uB2D9\uB2C8\uB2E4", "\u8BE5\u6587\u4EF6\u4E0D\u662F Wirwir \u9884\u8BBE", "\u0E44\u0E1F\u0E25\u0E4C\u0E19\u0E35\u0E49\u0E44\u0E21\u0E48\u0E43\u0E0A\u0E48\u0E1E\u0E23\u0E35\u0E40\u0E0B\u0E47\u0E15\u0E02\u0E2D\u0E07 Wirwir"],
  // --- las ondas guardadas (2026-11-29)
  Onda: ["Wave", "Onda", "Onde", "Uhina", "\u0412\u043E\u043B\u043D\u0430", "\u6CE2\u5F62", "\uD30C\uD615", "\u6CE2\u5F62", "\u0E04\u0E25\u0E37\u0E48\u0E19"],
  "Nombre de la onda": ["Wave name", "Nome da onda", "Nom de l\u2019onde", "Uhinaren izena", "\u0418\u043C\u044F \u0432\u043E\u043B\u043D\u044B", "\u6CE2\u5F62\u540D", "\uD30C\uD615 \uC774\uB984", "\u6CE2\u5F62\u540D\u79F0", "\u0E0A\u0E37\u0E48\u0E2D\u0E04\u0E25\u0E37\u0E48\u0E19"],
  "Falta el nombre de la onda": ["The wave needs a name", "Falta o nome da onda", "Il manque le nom de l\u2019onde", "Uhinaren izena falta da", "\u041D\u0443\u0436\u043D\u043E \u0438\u043C\u044F \u0432\u043E\u043B\u043D\u044B", "\u6CE2\u5F62\u540D\u304C\u3042\u308A\u307E\u305B\u3093", "\uD30C\uD615 \uC774\uB984\uC774 \uC5C6\uC2B5\uB2C8\uB2E4", "\u7F3A\u5C11\u6CE2\u5F62\u540D\u79F0", "\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E21\u0E35\u0E0A\u0E37\u0E48\u0E2D\u0E04\u0E25\u0E37\u0E48\u0E19"],
  "Ese archivo no es una onda de Wirwir": ["That file is not a Wirwir wave", "Esse arquivo n\xE3o \xE9 uma onda do Wirwir", "Ce fichier n\u2019est pas une onde de Wirwir", "Fitxategi hori ez da Wirwirren uhin bat", "\u042D\u0442\u043E\u0442 \u0444\u0430\u0439\u043B \u043D\u0435 \u0432\u043E\u043B\u043D\u0430 Wirwir", "\u3053\u306E\u30D5\u30A1\u30A4\u30EB\u306FWirwir\u306E\u6CE2\u5F62\u3067\u306F\u3042\u308A\u307E\u305B\u3093", "\uC774 \uD30C\uC77C\uC740 Wirwir \uD30C\uD615\uC774 \uC544\uB2D9\uB2C8\uB2E4", "\u8BE5\u6587\u4EF6\u4E0D\u662F Wirwir \u6CE2\u5F62", "\u0E44\u0E1F\u0E25\u0E4C\u0E19\u0E35\u0E49\u0E44\u0E21\u0E48\u0E43\u0E0A\u0E48\u0E04\u0E25\u0E37\u0E48\u0E19\u0E02\u0E2D\u0E07 Wirwir"],
  "Los audios abiertos desde el computador no quedan en el preset": ["Audio opened from the computer is not kept in the preset", "Os \xE1udios abertos do computador n\xE3o ficam na predefini\xE7\xE3o", "Les sons ouverts depuis l\u2019ordinateur ne restent pas dans le pr\xE9r\xE9glage", "Ordenagailutik irekitako audioak ez dira aurrezarpenean gelditzen", "\u0410\u0443\u0434\u0438\u043E, \u043E\u0442\u043A\u0440\u044B\u0442\u043E\u0435 \u0441 \u043A\u043E\u043C\u043F\u044C\u044E\u0442\u0435\u0440\u0430, \u043D\u0435 \u0441\u043E\u0445\u0440\u0430\u043D\u044F\u0435\u0442\u0441\u044F \u0432 \u043F\u0440\u0435\u0441\u0435\u0442\u0435", "\u30B3\u30F3\u30D4\u30E5\u30FC\u30BF\u30FC\u304B\u3089\u958B\u3044\u305F\u97F3\u58F0\u306F\u30D7\u30EA\u30BB\u30C3\u30C8\u306B\u6B8B\u308A\u307E\u305B\u3093", "\uCEF4\uD4E8\uD130\uC5D0\uC11C \uC5F0 \uC624\uB514\uC624\uB294 \uD504\uB9AC\uC14B\uC5D0 \uB0A8\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4", "\u4ECE\u7535\u8111\u6253\u5F00\u7684\u97F3\u9891\u4E0D\u4F1A\u4FDD\u5B58\u5728\u9884\u8BBE\u4E2D", "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E17\u0E35\u0E48\u0E40\u0E1B\u0E34\u0E14\u0E08\u0E32\u0E01\u0E04\u0E2D\u0E21\u0E1E\u0E34\u0E27\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E08\u0E30\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E40\u0E01\u0E47\u0E1A\u0E43\u0E19\u0E1E\u0E23\u0E35\u0E40\u0E0B\u0E47\u0E15"],
  // --- los parámetros
  Tipo: ["Type", "Tipo", "Type", "Mota", "\u0422\u0438\u043F", "\u30BF\u30A4\u30D7", "\uC720\uD615", "\u7C7B\u578B", "\u0E1B\u0E23\u0E30\u0E40\u0E20\u0E17"],
  Frecuencia: ["Frequency", "Frequ\xEAncia", "Fr\xE9quence", "Maiztasuna", "\u0427\u0430\u0441\u0442\u043E\u0442\u0430", "\u5468\u6CE2\u6570", "\uC8FC\uD30C\uC218", "\u9891\u7387", "\u0E04\u0E27\u0E32\u0E21\u0E16\u0E35\u0E48"],
  Resonancia: ["Resonance", "Resson\xE2ncia", "R\xE9sonance", "Erresonantzia", "\u0420\u0435\u0437\u043E\u043D\u0430\u043D\u0441", "\u30EC\u30BE\u30CA\u30F3\u30B9", "\uB808\uC870\uB10C\uC2A4", "\u5171\u632F", "\u0E40\u0E23\u0E42\u0E0B\u0E41\u0E19\u0E19\u0E0B\u0E4C"],
  Pendiente: ["Slope", "Inclina\xE7\xE3o", "Pente", "Malda", "\u041A\u0440\u0443\u0442\u0438\u0437\u043D\u0430", "\u30B9\u30ED\u30FC\u30D7", "\uAE30\uC6B8\uAE30", "\u659C\u7387", "\u0E04\u0E27\u0E32\u0E21\u0E0A\u0E31\u0E19"],
  Velocidad: ["Rate", "Velocidade", "Vitesse", "Abiadura", "\u0421\u043A\u043E\u0440\u043E\u0441\u0442\u044C", "\u901F\u3055", "\uC18D\uB3C4", "\u901F\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E40\u0E23\u0E47\u0E27"],
  Vaiv\u00E9n: ["Sweep", "Oscila\xE7\xE3o", "Balayage", "Kulunka", "\u041A\u0430\u0447\u0430\u043D\u0438\u0435", "\u63FA\u308C\u5E45", "\uD754\uB4E4\uB9BC", "\u6446\u52A8", "\u0E01\u0E32\u0E23\u0E41\u0E01\u0E27\u0E48\u0E07"],
  Mezcla: ["Mix", "Mistura", "M\xE9lange", "Nahasketa", "\u0421\u043C\u0435\u0441\u044C", "\u30DF\u30C3\u30AF\u30B9", "\uBBF9\uC2A4", "\u6DF7\u5408", "\u0E21\u0E34\u0E01\u0E0B\u0E4C"],
  Retardo: ["Delay", "Atraso", "Retard", "Atzerapena", "\u0417\u0430\u0434\u0435\u0440\u0436\u043A\u0430", "\u30C7\u30A3\u30EC\u30A4", "\uB51C\uB808\uC774", "\u5EF6\u8FDF", "\u0E14\u0E35\u0E40\u0E25\u0E22\u0E4C"],
  Feedback: ["Feedback", "Feedback", "Feedback", "Feedback", "\u041E\u0431\u0440\u0430\u0442\u043D\u0430\u044F \u0441\u0432\u044F\u0437\u044C", "\u30D5\u30A3\u30FC\u30C9\u30D0\u30C3\u30AF", "\uD53C\uB4DC\uBC31", "\u53CD\u9988", "\u0E1F\u0E35\u0E14\u0E41\u0E1A\u0E47\u0E01"],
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
  // --- Wirwir (antes «Sampler»)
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
  Golpe: ["One-shot", "Disparo", "Coup", "Kolpea", "\u0423\u0434\u0430\u0440", "\u30EF\u30F3\u30B7\u30E7\u30C3\u30C8", "\uC6D0\uC0F7", "\u5355\u6B21\u89E6\u53D1", "\u0E27\u0E31\u0E19\u0E0A\u0E47\u0E2D\u0E15"],
  "Esta zona": ["This zone", "Esta zona", "Cette zone", "Eremu hau", "\u042D\u0442\u0430 \u0437\u043E\u043D\u0430", "\u3053\u306E\u30BE\u30FC\u30F3", "\uC774 \uC874", "\u6B64\u533A\u57DF", "\u0E42\u0E0B\u0E19\u0E19\u0E35\u0E49"],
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
  "Realce de arm\xF3nicos": ["Harmonic enhancer", "Realce de harm\xF4nicos", "Rehausseur d\u2019harmoniques", "Harmonikoen indartzailea", "\u0423\u0441\u0438\u043B\u0438\u0442\u0435\u043B\u044C \u0433\u0430\u0440\u043C\u043E\u043D\u0438\u043A", "\u30CF\u30FC\u30E2\u30CB\u30C3\u30AF\u30FB\u30A8\u30F3\u30CF\u30F3\u30B5\u30FC", "\uD558\uBAA8\uB2C9 \uC778\uD578\uC11C", "\u8C10\u6CE2\u589E\u5F3A", "\u0E15\u0E31\u0E27\u0E40\u0E2A\u0E23\u0E34\u0E21\u0E2E\u0E32\u0E23\u0E4C\u0E21\u0E2D\u0E19\u0E34\u0E01"],
  Resonador: ["Resonator", "Ressonador", "R\xE9sonateur", "Erresonadorea", "\u0420\u0435\u0437\u043E\u043D\u0430\u0442\u043E\u0440", "\u30EC\u30BE\u30CD\u30FC\u30BF\u30FC", "\uB808\uC870\uB124\uC774\uD130", "\u5171\u9E23\u5668", "\u0E15\u0E31\u0E27\u0E2A\u0E31\u0E48\u0E19\u0E1E\u0E49\u0E2D\u0E07"],
  Cuerpo: ["Body", "Corpo", "Corps", "Gorputza", "\u041A\u043E\u0440\u043F\u0443\u0441", "\u30DC\u30C7\u30A3", "\uBC14\uB514", "\u7434\u4F53", "\u0E1A\u0E2D\u0E14\u0E35\u0E49"],
  "\xCDndice del realce": ["Enhancer index", "\xCDndice do realce", "Indice du rehausseur", "Indartzailearen indizea", "\u0418\u043D\u0434\u0435\u043A\u0441 \u0443\u0441\u0438\u043B\u0438\u0442\u0435\u043B\u044F", "\u30A8\u30F3\u30CF\u30F3\u30B5\u30FC\u306E\u30A4\u30F3\u30C7\u30C3\u30AF\u30B9", "\uC778\uD578\uC11C \uC778\uB371\uC2A4", "\u589E\u5F3A\u6307\u6570", "\u0E14\u0E31\u0E0A\u0E19\u0E35\u0E02\u0E2D\u0E07\u0E15\u0E31\u0E27\u0E40\u0E2A\u0E23\u0E34\u0E21"],
  "Raz\xF3n del realce": ["Enhancer ratio", "Raz\xE3o do realce", "Rapport du rehausseur", "Indartzailearen arrazoia", "\u0421\u043E\u043E\u0442\u043D\u043E\u0448\u0435\u043D\u0438\u0435 \u0443\u0441\u0438\u043B\u0438\u0442\u0435\u043B\u044F", "\u30A8\u30F3\u30CF\u30F3\u30B5\u30FC\u306E\u30EC\u30B7\u30AA", "\uC778\uD578\uC11C \uBE44\uC728", "\u589E\u5F3A\u6BD4\u7387", "\u0E2D\u0E31\u0E15\u0E23\u0E32\u0E2A\u0E48\u0E27\u0E19\u0E02\u0E2D\u0E07\u0E15\u0E31\u0E27\u0E40\u0E2A\u0E23\u0E34\u0E21"],
  "Realimentaci\xF3n del resonador": ["Resonator feedback", "Realimenta\xE7\xE3o do ressonador", "R\xE9injection du r\xE9sonateur", "Erresonadorearen atzeraelikadura", "\u041E\u0431\u0440\u0430\u0442\u043D\u0430\u044F \u0441\u0432\u044F\u0437\u044C \u0440\u0435\u0437\u043E\u043D\u0430\u0442\u043E\u0440\u0430", "\u30EC\u30BE\u30CD\u30FC\u30BF\u30FC\u306E\u30D5\u30A3\u30FC\u30C9\u30D0\u30C3\u30AF", "\uB808\uC870\uB124\uC774\uD130 \uD53C\uB4DC\uBC31", "\u5171\u9E23\u5668\u53CD\u9988", "\u0E1F\u0E35\u0E14\u0E41\u0E1A\u0E47\u0E01\u0E02\u0E2D\u0E07\u0E15\u0E31\u0E27\u0E2A\u0E31\u0E48\u0E19\u0E1E\u0E49\u0E2D\u0E07"],
  "Raz\xF3n del resonador": ["Resonator ratio", "Raz\xE3o do ressonador", "Rapport du r\xE9sonateur", "Erresonadorearen arrazoia", "\u0421\u043E\u043E\u0442\u043D\u043E\u0448\u0435\u043D\u0438\u0435 \u0440\u0435\u0437\u043E\u043D\u0430\u0442\u043E\u0440\u0430", "\u30EC\u30BE\u30CD\u30FC\u30BF\u30FC\u306E\u30EC\u30B7\u30AA", "\uB808\uC870\uB124\uC774\uD130 \uBE44\uC728", "\u5171\u9E23\u5668\u6BD4\u7387", "\u0E2D\u0E31\u0E15\u0E23\u0E32\u0E2A\u0E48\u0E27\u0E19\u0E02\u0E2D\u0E07\u0E15\u0E31\u0E27\u0E2A\u0E31\u0E48\u0E19\u0E1E\u0E49\u0E2D\u0E07"],
  "Tama\xF1o del cuerpo": ["Body size", "Tamanho do corpo", "Taille du corps", "Gorputzaren tamaina", "\u0420\u0430\u0437\u043C\u0435\u0440 \u043A\u043E\u0440\u043F\u0443\u0441\u0430", "\u30DC\u30C7\u30A3\u306E\u30B5\u30A4\u30BA", "\uBC14\uB514 \uD06C\uAE30", "\u7434\u4F53\u5927\u5C0F", "\u0E02\u0E19\u0E32\u0E14\u0E1A\u0E2D\u0E14\u0E35\u0E49"],
  "Tipo de cuerpo": ["Body type", "Tipo de corpo", "Type de corps", "Gorputz mota", "\u0422\u0438\u043F \u043A\u043E\u0440\u043F\u0443\u0441\u0430", "\u30DC\u30C7\u30A3\u306E\u30BF\u30A4\u30D7", "\uBC14\uB514 \uD0C0\uC785", "\u7434\u4F53\u7C7B\u578B", "\u0E0A\u0E19\u0E34\u0E14\u0E1A\u0E2D\u0E14\u0E35\u0E49"],
  Largo: ["Length", "Comprimento", "Longueur", "Luzera", "\u0414\u043B\u0438\u043D\u0430", "\u9577\u3055", "\uAE38\uC774", "\u957F\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E22\u0E32\u0E27"],
  Realce: ["Enhance", "Realce", "Rehausse", "Indartzea", "\u0423\u0441\u0438\u043B\u0435\u043D\u0438\u0435", "\u30A8\u30F3\u30CF\u30F3\u30B9", "\uAC15\uC870", "\u589E\u5F3A", "\u0E01\u0E32\u0E23\u0E40\u0E2A\u0E23\u0E34\u0E21"],
  "\xCDndice": ["Index", "\xCDndice", "Indice", "Indizea", "\u0418\u043D\u0434\u0435\u043A\u0441", "\u30A4\u30F3\u30C7\u30C3\u30AF\u30B9", "\uC778\uB371\uC2A4", "\u6307\u6570", "\u0E14\u0E31\u0E0A\u0E19\u0E35"],
  "Tama\xF1o": ["Size", "Tamanho", "Taille", "Tamaina", "\u0420\u0430\u0437\u043C\u0435\u0440", "\u30B5\u30A4\u30BA", "\uD06C\uAE30", "\u5927\u5C0F", "\u0E02\u0E19\u0E32\u0E14"],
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
  const m = /^(Banda|Capa|Ruta) (\d+)(?:: (.+))?$/.exec(String(texto));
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
for (let k = 1; k <= 16; k++) TEXTOS[`Paso ${k}`] = TEXTOS.Paso.map((x) => `${x} ${k}`);

// comun/espectros.js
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

// ecualizador/caratula.js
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

// ecualizador/index.js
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
