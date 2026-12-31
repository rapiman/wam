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
        const N2 = this._N;
        const table = new Float32Array(N2 + 1);
        if (linear)
          for (let n = 0; n <= N2; ++n)
            table[n] = n / N2;
        else
          for (let n = 0; n <= N2; ++n)
            table[n] = (n / N2) ** e;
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

// wirwir/descriptor.json
var descriptor_default = {
  identifier: "org.wedwed.pizarrita.wirwir",
  name: "Wirwir",
  vendor: "Pizarrita",
  description: "Wirwir: sampler y sintetizador por zonas: piano, bater\xEDa o tajadas, hasta tres capas por sonido (audio u oscilador con ondas dibujadas, fila de ondas, sync y un\xEDsono)",
  version: "0.1.0",
  apiVersion: "2.0.0",
  thumbnail: "",
  keywords: ["instrument", "sampler", "synth", "wavetable"],
  isInstrument: true,
  website: "",
  hasAudioInput: false,
  hasAudioOutput: true,
  hasAutomationInput: true,
  hasAutomationOutput: false,
  hasMidiInput: true,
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

// wirwir/nucleo.js
function nucleoWirwir(oscilador, filtroZ, efectos) {
  const TIPOS_FILTRO = ["Apagado", "Pasa bajos", "Pasa altos", "Pasa banda", "Morph"];
  const Z = filtroZ();
  const FX = efectos ? efectos() : null;
  const FORMAS = ["Seno", "Tri\xE1ngulo", "Cuadrada", "Sierra", "Azar"];
  const DESTINOS = ["Altura", "Volumen", "Filtro", "Distorsi\xF3n", "Paneo", "Sync", "Onda"];
  const FUENTES_M = ["Ninguna", "Vaiv\xE9n 1", "Vaiv\xE9n 2", "Envolvente de volumen", "Envolvente de filtro", "Envolvente de altura", "Intensidad", "Tecla", "Azar por nota", "Rueda de modulaci\xF3n", "Aftertouch", "Macro 1", "Macro 2", "Macro 3", "Macro 4", "Pasos"];
  const MACROS = 4;
  const DESTINOS_M = ["Altura", "Volumen", "Paneo", "Corte", "Resonancia", "Sync", "Posici\xF3n de la onda", "Apertura del un\xEDsono", "Ancho de pulso", "Velocidad del vaiv\xE9n 1", "Velocidad del vaiv\xE9n 2", "Morph del filtro", "Transformaci\xF3n del filtro", "Modulaci\xF3n entre capas", "Doblado de la fase", "Corte del filtro 2", "Formante"];
  const CAPAS_M = ["Todas", "1", "2", "3"];
  const RUTAS = 8;
  const POLARIDAD = ["+", "x", "\u2212"];
  const CUERPOS = ["Madera", "Campana", "Caja"];
  const TRAMOS = [
    ["A", "Ataque"],
    ["D", "Decaimiento"],
    ["S", "Pendiente"],
    ["R", "Soltado"]
  ];
  const vaiven = (k) => [
    { id: `l${k}f`, nombre: `Forma del vaiv\xE9n ${k}`, corto: "Forma", grupo: `v${k}`, tipo: "choice", opciones: FORMAS, defecto: 0, min: 0, max: FORMAS.length - 1 },
    { id: `l${k}v`, nombre: `Velocidad del vaiv\xE9n ${k}`, corto: "Velocidad", grupo: `v${k}`, min: 0.05, max: 30, defecto: 2, unidad: "Hz", paso: 0.01, dec: 2, log: true },
    { id: `l${k}p`, nombre: `Profundidad del vaiv\xE9n ${k}`, corto: "Profundidad", grupo: `v${k}`, min: 0, max: 100, defecto: 0, unidad: "%", paso: 1 },
    { id: `l${k}d`, nombre: `Destino del vaiv\xE9n ${k}`, corto: "Destino", grupo: `v${k}`, tipo: "choice", opciones: DESTINOS, defecto: k === 1 ? 0 : 2, min: 0, max: DESTINOS.length - 1 },
    // (2026-12-30, JP: «que vaya matando el vibrato») con altura o volumen de destino, el vaivén va por
    // nota: entra de a poco en «Entrada» ms desde que se toca y se apaga en «Al soltar» ms al soltar.
    // Y con «Se apaga en» (JP: «un vibrato que no sea infinito, que se vaya apagando si es largo»), pasada
    // la entrada se va apagando solo, aunque la tecla siga, en esos ms. En 0 las tres, como antes (todo
    // el instrumento a la vez, también sobre la cola).
    { id: `l${k}e`, nombre: `Entrada del vaiv\xE9n ${k}`, corto: "Entrada", grupo: `v${k}`, min: 0, max: 3e3, defecto: 0, unidad: "ms", paso: 1 },
    { id: `l${k}s`, nombre: `Al soltar del vaiv\xE9n ${k}`, corto: "Al soltar", grupo: `v${k}`, min: 0, max: 3e3, defecto: 0, unidad: "ms", paso: 1 },
    // (JP: «lo mismo con el vibrato, sostenido o cuánto dura») «Dura»: cuánto se queda entero, pasada la
    // entrada, antes de empezar a apagarse; con «Se apaga en» en 0, sostenido mientras dure la nota.
    { id: `l${k}h`, nombre: `Dura (vaiv\xE9n ${k})`, corto: "Dura", grupo: `v${k}`, min: 0, max: 2e4, defecto: 0, unidad: "ms", paso: 10 },
    { id: `l${k}t`, nombre: `Se apaga en (vaiv\xE9n ${k})`, corto: "Se apaga en", grupo: `v${k}`, min: 0, max: 2e4, defecto: 0, unidad: "ms", paso: 10 }
  ];
  const ruta = (r) => [
    { id: `m${r}f`, nombre: `Ruta ${r}: fuente`, corto: "Fuente", grupo: `m${r}`, tipo: "choice", opciones: FUENTES_M, defecto: 0, min: 0, max: FUENTES_M.length - 1 },
    { id: `m${r}d`, nombre: `Ruta ${r}: destino`, corto: "Destino", grupo: `m${r}`, tipo: "choice", opciones: DESTINOS_M, defecto: 0, min: 0, max: DESTINOS_M.length - 1 },
    { id: `m${r}k`, nombre: `Ruta ${r}: capa`, corto: "Capa", grupo: `m${r}`, tipo: "choice", opciones: CAPAS_M, defecto: 0, min: 0, max: CAPAS_M.length - 1 },
    { id: `m${r}c`, nombre: `Ruta ${r}: cantidad`, corto: "Cantidad", grupo: `m${r}`, min: -100, max: 100, defecto: 0, unidad: "%", paso: 1 }
  ];
  const macro = (k) => ({ id: `mac${k}`, nombre: `Macro ${k}`, grupo: "macros", min: 0, max: 100, defecto: 0, unidad: "%", paso: 0.1, dec: 1 });
  const tiempo = (defecto) => ({ min: 0.5, max: 1e4, defecto, unidad: "ms", paso: 0.1, dec: 1, log: true });
  const nivel = (defecto, bipolar) => ({ min: bipolar ? -100 : 0, max: 100, defecto, unidad: "%", paso: 1 });
  const polaridades = (k, pre, sub, que) => TRAMOS.map(([L, nom]) => ({
    id: `c${k}${pre}${L}`,
    nombre: `${que}: ${nom}`,
    corto: L,
    sub,
    tipo: "choice",
    opciones: POLARIDAD,
    defecto: 0,
    min: 0,
    max: 2,
    angosto: true
  }));
  const capa = (k) => {
    const P = (lista, grupo) => lista.map((p) => ({ ...p, id: p.id.startsWith(`c${k}`) ? p.id : `c${k}${p.id}`, nombre: `Capa ${k}: ${p.nombre}`, grupo: `c${k}${grupo}` }));
    return [
      ...P(
        [
          { id: "niv", nombre: "Nivel", sub: "capa", min: -40, max: 12, defecto: 0, unidad: "dB", paso: 0.1, dec: 1 },
          { id: "afi", nombre: "Afinaci\xF3n", sub: "capa", min: -24, max: 24, defecto: 0, unidad: "st", paso: 0.01, dec: 2 },
          { id: "ret", nombre: "Retardo de entrada", corto: "Retardo", sub: "capa", min: 0, max: 2e3, defecto: 0, unidad: "ms", paso: 1 },
          { id: "osy", nombre: "Sync", sub: "capa", min: 1, max: 16, defecto: 1, paso: 0.01, dec: 2 },
          { id: "ose", nombre: "Sync por la envolvente de altura", corto: "Sync por altura", sub: "capa", min: -15, max: 15, defecto: 0, paso: 0.01, dec: 2 },
          { id: "opo", nombre: "Posici\xF3n de la onda", corto: "Posici\xF3n", sub: "capa", min: 0, max: 100, defecto: 0, unidad: "%", paso: 0.1, dec: 1 },
          { id: "uvo", nombre: "Voces del un\xEDsono", corto: "Un\xEDsono", sub: "capa", min: 1, max: 8, defecto: 1, paso: 1 },
          { id: "uaf", nombre: "Apertura de afinaci\xF3n del un\xEDsono", corto: "Apertura", sub: "capa", min: 0, max: 100, defecto: 20, unidad: "ct", paso: 0.1, dec: 1 },
          { id: "uan", nombre: "Apertura est\xE9reo del un\xEDsono", corto: "Est\xE9reo", sub: "capa", min: 0, max: 100, defecto: 50, unidad: "%", paso: 1 },
          { id: "ope", nombre: "Posici\xF3n de la onda por la envolvente de altura", corto: "Posici\xF3n por altura", sub: "capa", min: -100, max: 100, defecto: 0, unidad: "%", paso: 0.1, dec: 1 },
          // (2026-11-30, del Massive) doblar la fase del oscilador, y el anillo o la FM por la capa anterior
          { id: "ofo", nombre: "Formante", sub: "capa", min: 0, max: 100, defecto: 0, unidad: "%", paso: 1 },
          { id: "obe", nombre: "Doblado de la fase", corto: "Doblado", sub: "capa", min: -100, max: 100, defecto: 0, unidad: "%", paso: 1 },
          { id: "xmo", nombre: "Modulaci\xF3n por la capa anterior", corto: "Modulaci\xF3n", sub: "capa", tipo: "choice", opciones: ["Ninguna", "Anillo", "FM"], defecto: 0, min: 0, max: 2 },
          { id: "xmi", nombre: "Cantidad de modulaci\xF3n por la capa anterior", corto: "Cantidad", sub: "capa", min: 0, max: 100, defecto: 50, unidad: "%", paso: 1 },
          { id: "vat", nombre: "Ataque del volumen", corto: "Ataque", sub: "env", ...tiempo(2) },
          { id: "val", nombre: "Nivel de ataque del volumen", corto: "Cima", sub: "env", ...nivel(100) },
          { id: "vdt", nombre: "Decaimiento del volumen", corto: "Decaimiento", sub: "env", ...tiempo(300) },
          { id: "vbp", nombre: "Quiebre del volumen", corto: "Quiebre", sub: "env", ...nivel(100) },
          { id: "vst", nombre: "Pendiente del volumen", corto: "Pendiente", sub: "env", ...tiempo(300) },
          { id: "vsl", nombre: "Sostenido del volumen", corto: "Sostenido", sub: "env", ...nivel(100) },
          { id: "vrt", nombre: "Soltado del volumen", corto: "Soltado", sub: "env", ...tiempo(200) },
          { id: "vvs", nombre: "Sensibilidad del volumen", corto: "Sensibilidad", sub: "vel", min: 0, max: 100, defecto: 70, unidad: "%", paso: 1 },
          { id: "vvt", nombre: "Tiempos del volumen por intensidad", corto: "Tiempo", sub: "vel", min: 0, max: 100, defecto: 0, unidad: "%", paso: 1 },
          ...polaridades(k, "vvp", "vel", "Intensidad en los tiempos del volumen"),
          { id: "vkt", nombre: "Tiempos del volumen por tecla", corto: "Tiempo", sub: "tec", min: 0, max: 100, defecto: 0, unidad: "%", paso: 1 },
          ...polaridades(k, "vkp", "tec", "Tecla en los tiempos del volumen")
        ],
        "vol"
      ),
      ...P(
        [
          { id: "ft", nombre: "Tipo de filtro", corto: "Tipo", sub: "capa", tipo: "choice", opciones: TIPOS_FILTRO, defecto: 0, min: 0, max: TIPOS_FILTRO.length - 1 },
          { id: "fc", nombre: "Corte", sub: "capa", min: 20, max: 2e4, defecto: 2e3, unidad: "Hz", paso: 1, log: true },
          { id: "fr", nombre: "Resonancia", sub: "capa", min: 0, max: 100, defecto: 10, unidad: "%", paso: 1 },
          { id: "fi", nombre: "Intensidad del filtro", corto: "Intensidad", sub: "capa", min: -8, max: 8, defecto: 0, unidad: "oct", paso: 0.05, dec: 2 },
          { id: "zcu", nombre: "Cubo del filtro", corto: "Cubo", sub: "zp", tipo: "choice", opciones: Z.NOMBRES, defecto: 0, min: 0, max: Z.NOMBRES.length - 1 },
          { id: "zmo", nombre: "Morph del filtro", corto: "Morph", sub: "zp", min: 0, max: 100, defecto: 0, unidad: "%", paso: 0.1, dec: 1 },
          // (2026-11-30, del Massive) el filtro 2: de estado variable, en serie (después del 1) o en
          // paralelo (los dos sobre lo mismo); «Mezcla»: cuánto se oye de él (en paralelo, 50 % es mitad
          // y mitad). Lo mueve la envolvente del filtro con su propia intensidad.
          { id: "f2t", nombre: "Tipo del filtro 2", corto: "Tipo", sub: "f2", tipo: "choice", opciones: TIPOS_FILTRO.slice(0, 4), defecto: 0, min: 0, max: 3 },
          { id: "f2m", nombre: "Conexi\xF3n del filtro 2", corto: "Conexi\xF3n", sub: "f2", tipo: "choice", opciones: ["Serie", "Paralelo"], defecto: 0, min: 0, max: 1 },
          { id: "f2c", nombre: "Corte del filtro 2", corto: "Corte", sub: "f2", min: 20, max: 2e4, defecto: 5e3, unidad: "Hz", paso: 1, log: true },
          { id: "f2r", nombre: "Resonancia del filtro 2", corto: "Resonancia", sub: "f2", min: 0, max: 100, defecto: 10, unidad: "%", paso: 1 },
          { id: "f2i", nombre: "Intensidad del filtro 2", corto: "Intensidad", sub: "f2", min: -8, max: 8, defecto: 0, unidad: "oct", paso: 0.05, dec: 2 },
          { id: "f2b", nombre: "Mezcla del filtro 2", corto: "Mezcla", sub: "f2", min: 0, max: 100, defecto: 100, unidad: "%", paso: 1 },
          { id: "ztr", nombre: "Transformaci\xF3n del filtro", corto: "Transformaci\xF3n", sub: "zp", min: 0, max: 100, defecto: 0, unidad: "%", paso: 0.1, dec: 1 },
          { id: "fl0", nombre: "Nivel inicial del filtro", corto: "Inicio", sub: "env", ...nivel(0, true) },
          { id: "fat", nombre: "Ataque del filtro", corto: "Ataque", sub: "env", ...tiempo(2) },
          { id: "fal", nombre: "Nivel de ataque del filtro", corto: "Cima", sub: "env", ...nivel(100, true) },
          { id: "fdt", nombre: "Decaimiento del filtro", corto: "Decaimiento", sub: "env", ...tiempo(300) },
          { id: "fbp", nombre: "Quiebre del filtro", corto: "Quiebre", sub: "env", ...nivel(50, true) },
          { id: "fst", nombre: "Pendiente del filtro", corto: "Pendiente", sub: "env", ...tiempo(600) },
          { id: "fsl", nombre: "Sostenido del filtro", corto: "Sostenido", sub: "env", ...nivel(0, true) },
          { id: "frt", nombre: "Soltado del filtro", corto: "Soltado", sub: "env", ...tiempo(200) },
          { id: "frl", nombre: "Nivel final del filtro", corto: "Final", sub: "env", ...nivel(0, true) },
          { id: "fvi", nombre: "Intensidad del filtro por intensidad", corto: "Intensidad", sub: "vel", min: -100, max: 100, defecto: 0, unidad: "%", paso: 1 },
          { id: "fvt", nombre: "Tiempos del filtro por intensidad", corto: "Tiempo", sub: "vel", min: 0, max: 100, defecto: 0, unidad: "%", paso: 1 },
          ...polaridades(k, "fvp", "vel", "Intensidad en los tiempos del filtro"),
          { id: "fkc", nombre: "Corte por tecla", corto: "Corte", sub: "tec", min: -200, max: 200, defecto: 0, unidad: "%", paso: 1 },
          { id: "fkt", nombre: "Tiempos del filtro por tecla", corto: "Tiempo", sub: "tec", min: 0, max: 100, defecto: 0, unidad: "%", paso: 1 },
          ...polaridades(k, "fkp", "tec", "Tecla en los tiempos del filtro")
        ],
        "fil"
      ),
      ...P(
        [
          { id: "pi", nombre: "Intensidad de la altura", corto: "Intensidad", sub: "capa", min: 0, max: 24, defecto: 12, unidad: "st", paso: 0.01, dec: 2 },
          { id: "pl0", nombre: "Nivel inicial de la altura", corto: "Inicio", sub: "env", ...nivel(0, true) },
          { id: "pat", nombre: "Ataque de la altura", corto: "Ataque", sub: "env", ...tiempo(2) },
          { id: "pal", nombre: "Nivel de ataque de la altura", corto: "Cima", sub: "env", ...nivel(0, true) },
          { id: "pdt", nombre: "Decaimiento de la altura", corto: "Decaimiento", sub: "env", ...tiempo(100) },
          { id: "prt", nombre: "Soltado de la altura", corto: "Soltado", sub: "env", ...tiempo(200) },
          { id: "prl", nombre: "Nivel final de la altura", corto: "Final", sub: "env", ...nivel(0, true) },
          { id: "pvi", nombre: "Intensidad de la altura por intensidad", corto: "Intensidad", sub: "vel", min: -100, max: 100, defecto: 0, unidad: "%", paso: 1 },
          { id: "pvt", nombre: "Tiempos de la altura por intensidad", corto: "Tiempo", sub: "vel", min: -100, max: 100, defecto: 0, unidad: "%", paso: 1 }
        ],
        "alt"
      ),
      ...P(
        [
          { id: "mhm", nombre: "Realce de arm\xF3nicos", corto: "Arm\xF3nicos", sub: "mdf1", min: 0, max: 100, defecto: 0, unidad: "%", paso: 1 },
          { id: "mhi", nombre: "\xCDndice del realce", corto: "\xCDndice", sub: "mdf1", min: 0, max: 100, defecto: 30, unidad: "%", paso: 1 },
          { id: "mhz", nombre: "Raz\xF3n del realce", corto: "Raz\xF3n", sub: "mdf1", min: 0.5, max: 8, defecto: 2, paso: 0.01, dec: 2 },
          { id: "mrm", nombre: "Resonador", sub: "mdf2", min: 0, max: 100, defecto: 0, unidad: "%", paso: 1 },
          { id: "mrf", nombre: "Realimentaci\xF3n del resonador", corto: "Feedback", sub: "mdf2", min: 0, max: 99, defecto: 70, unidad: "%", paso: 1 },
          { id: "mrz", nombre: "Raz\xF3n del resonador", corto: "Raz\xF3n", sub: "mdf2", min: 0.25, max: 4, defecto: 1, paso: 0.01, dec: 2 },
          { id: "mcm", nombre: "Cuerpo", sub: "mdf3", min: 0, max: 100, defecto: 0, unidad: "%", paso: 1 },
          { id: "mct", nombre: "Tama\xF1o del cuerpo", corto: "Tama\xF1o", sub: "mdf3", min: 0.5, max: 2, defecto: 1, paso: 0.01, dec: 2 },
          { id: "mcy", nombre: "Tipo de cuerpo", corto: "Tipo", sub: "mdf3", tipo: "choice", opciones: CUERPOS, defecto: 0, min: 0, max: CUERPOS.length - 1 }
        ],
        "mdf"
      )
    ];
  };
  const PARAMS = [
    { id: "vol", nombre: "Volumen", grupo: "general", min: -60, max: 6, defecto: 0, unidad: "dB", paso: 0.1, dec: 1 },
    { id: "afinar", nombre: "Afinaci\xF3n", grupo: "general", min: -24, max: 24, defecto: 0, unidad: "st", paso: 0.01, dec: 2 },
    { id: "gat", nombre: "Ataque general", corto: "Ataque", grupo: "general", min: -50, max: 50, defecto: 0, paso: 1 },
    { id: "gdt", nombre: "Decaimiento general", corto: "Decaimiento", grupo: "general", min: -50, max: 50, defecto: 0, paso: 1 },
    { id: "grt", nombre: "Soltado general", corto: "Soltado", grupo: "general", min: -50, max: 50, defecto: 0, paso: 1 },
    // (2026-11-30, del Massive) mono, ligado y portamento
    { id: "mono", nombre: "Modo de voces", corto: "Modo", grupo: "general", tipo: "choice", opciones: ["Polif\xF3nico", "Mono", "Ligado"], defecto: 0, min: 0, max: 2 },
    { id: "porta", nombre: "Portamento", grupo: "general", min: 0, max: 2e3, defecto: 0, unidad: "ms", paso: 1 },
    // (2026-12-30, JP: «que sea un parámetro, quizá necesitamos diferentes ligados») en «Ligado», qué hace
    // una nota ligada que cae en la muestra de otra zona: vuelve a atacar (como antes), se funde con la
    // de antes partiendo en su loop (en «Fundido del ligado» ms), o sigue con la muestra que sonaba.
    { id: "liga", nombre: "Ligado entre muestras", corto: "Entre muestras", grupo: "general", tipo: "choice", opciones: ["Vuelve a atacar", "Funde", "Sigue la muestra"], defecto: 0, min: 0, max: 2 },
    { id: "ligaT", nombre: "Fundido del ligado", corto: "Fundido", grupo: "general", min: 5, max: 500, defecto: 40, unidad: "ms", paso: 1 },
    { id: "dist", nombre: "Distorsi\xF3n", grupo: "color", min: 0, max: 36, defecto: 0, unidad: "dB", paso: 0.5, dec: 1 },
    { id: "dmez", nombre: "Mezcla de la distorsi\xF3n", corto: "Mezcla", grupo: "color", min: 0, max: 100, defecto: 100, unidad: "%", paso: 1 },
    { id: "ruido", nombre: "Ruido", grupo: "color", min: 0, max: 100, defecto: 0, unidad: "%", paso: 1 },
    { id: "ruidoColor", nombre: "Color del ruido", corto: "Color", grupo: "color", tipo: "choice", opciones: ["Blanco", "Rosa", "Caf\xE9"], defecto: 0, min: 0, max: 2 },
    { id: "desaf", nombre: "Desafinado", grupo: "color", min: 0, max: 100, defecto: 0, unidad: "ct", paso: 1 },
    { id: "sub", nombre: "Sub", grupo: "color", min: 0, max: 100, defecto: 0, unidad: "%", paso: 1 },
    { id: "subOct", nombre: "Octava del sub", corto: "Octava", grupo: "color", tipo: "choice", opciones: ["\u22121", "\u22122"], defecto: 0, min: 0, max: 1 },
    { id: "subForma", nombre: "Forma del sub", corto: "Forma", grupo: "color", tipo: "choice", opciones: ["Seno", "Cuadrada"], defecto: 0, min: 0, max: 1 },
    ...vaiven(1),
    ...vaiven(2),
    ...Array.from({ length: MACROS }, (_, i) => macro(i + 1)),
    // (2026-11-30, el «Stepper» del Massive) los pasos: dieciséis valores al tempo, fuente de la matriz
    { id: "pav", nombre: "Velocidad de los pasos", corto: "Velocidad", grupo: "pasos", tipo: "choice", opciones: ["1/4", "1/8", "1/16", "1/32", "1/8 tresillo", "1/16 tresillo"], defecto: 2, min: 0, max: 5 },
    { id: "pal", nombre: "Largo de los pasos", corto: "Largo", grupo: "pasos", min: 1, max: 16, defecto: 16, paso: 1 },
    { id: "pas", nombre: "Suavizado de los pasos", corto: "Suavizado", grupo: "pasos", min: 0, max: 100, defecto: 0, unidad: "%", paso: 1 },
    ...Array.from({ length: 16 }, (_, i) => ({ id: `pa${i + 1}`, nombre: `Paso ${i + 1}`, grupo: "pasosv", min: 0, max: 100, defecto: 0, unidad: "%", paso: 1 })),
    ...Array.from({ length: RUTAS }, (_, i) => ruta(i + 1)).flat(),
    ...capa(1),
    ...capa(2),
    ...capa(3),
    ...FX ? FX.PARAMS : []
  ];
  const VOCES = 32;
  const CRUCE_S = 4e-3;
  const AHOGO_S = 6e-3;
  const BORDE_S = 2e-3;
  const SALTO_S = 0.03;
  const UNI = 8;
  const CADA = 16;
  const dB = (x) => Math.pow(10, x / 20);
  const val = (p, id, def) => p[id] === void 0 ? def : p[id];
  const POL = [1, 0, -1];
  const porTiempo = (pol, cant, x) => Math.pow(2, POL[Math.round(pol)] * cant * x * 3);
  const { armonicosDeOsc, tablasDibujadas, tablasDeFila, tablaPara, cicloDibujado, armonicosDeCiclo, cruda, onda, oscilar } = oscilador();
  function crear(fm) {
    const fx = FX ? FX.crear(fm) : null;
    const muestras = /* @__PURE__ */ new Map();
    let zonas = [];
    const voces = [];
    let orden = 0;
    const lfo = [
      { fase: 0, azar: 0 },
      { fase: 0, azar: 0 }
    ];
    let semilla = 22222;
    const azar = () => {
      semilla = semilla * 1664525 + 1013904223 >>> 0;
      return semilla / 2147483648 - 1;
    };
    let mVol = new Float32Array(128);
    let mVk = [new Float32Array(128), new Float32Array(128)];
    const altK = [0, 0];
    const pnK = [false, false];
    const volK = [false, false];
    const eK = [0, 0];
    const sK = [0, 0];
    const tK = [0, 0];
    const hK = [0, 0];
    const fV = (v2, k) => {
      if (!pnK[k]) return 1;
      let f = eK[k] > 0 ? Math.min(1, v2.edad / eK[k]) : 1;
      if (tK[k] > 0) f *= Math.max(0, 1 - Math.max(0, v2.edad - eK[k] - hK[k]) / tK[k]);
      if (sK[k] > 0 && v2.edadSuelta >= 0) f *= Math.max(0, 1 - (v2.edad - v2.edadSuelta) / sK[k]);
      return f;
    };
    let mFil = new Float32Array(128);
    let mDis = new Float32Array(128);
    let mPan = new Float32Array(128);
    let mSyn = new Float32Array(128);
    let mOnd = new Float32Array(128);
    let mV1 = new Float32Array(128);
    let mV2 = new Float32Array(128);
    let rueda = 0;
    let presionCanal = 0;
    let doblez = 0;
    let rangoDoblez = 2;
    const rpn = [127, 127];
    let semillaN = 33333;
    const azarN = () => {
      semillaN = semillaN * 1664525 + 1013904223 >>> 0;
      return semillaN / 2147483648 - 1;
    };
    const IDS_M = Array.from({ length: RUTAS }, (_, i) => ["f", "d", "k", "c"].map((x) => `m${i + 1}${x}`));
    const IDS_MAC = Array.from({ length: MACROS }, (_, i) => `mac${i + 1}`);
    let tempoBpm = 120;
    let pasoFase = 0;
    let pasoVal = 0;
    let mPa = new Float32Array(128);
    const pasos = new Float64Array(16);
    const IDS_PA = Array.from({ length: 16 }, (_, i) => `pa${i + 1}`);
    const DUR_PASOS = [1, 0.5, 0.25, 0.125, 1 / 3, 1 / 6];
    const frac = (x) => x - Math.floor(x);
    const unisono = (cap, g, rUni) => {
      const uN = Math.max(1, Math.min(UNI, Math.round(g.uvo)));
      cap.uN = uN;
      if (uN <= 1) return 0;
      const ab = Math.max(0, g.uaf + rUni) / 2400;
      const es = Math.max(0, Math.min(100, g.uan)) / 100;
      if (cap.uKN === uN && cap.uKA === ab && cap.uKE === es) return cap.uKR;
      cap.uKN = uN;
      cap.uKA = ab;
      cap.uKE = es;
      for (let u = 0; u < uN; u++) {
        const o = 2 * u / (uN - 1) - 1;
        cap.uRa[u] = Math.pow(2, o * ab);
        const a = (o * es + 1) * Math.PI / 4;
        cap.uGL[u] = Math.cos(a) * Math.SQRT2;
        cap.uGR[u] = Math.sin(a) * Math.SQRT2;
      }
      cap.uS = 1 / Math.sqrt(uN);
      cap.uKR = Math.pow(2, ab);
      return cap.uKR;
    };
    const svf = (s, o, x, gg, kk, tipo) => {
      const a1 = 1 / (1 + gg * (gg + kk));
      const a2 = gg * a1;
      const a3 = gg * a2;
      const v3 = x - s[o + 1];
      const v1 = a1 * s[o] + a2 * v3;
      const v2 = s[o + 1] + a2 * s[o] + a3 * v3;
      s[o] = 2 * v1 - s[o];
      s[o + 1] = 2 * v2 - s[o + 1];
      return tipo === 1 ? v2 : tipo === 2 ? x - kk * v1 - v2 : v1;
    };
    const colorear = (v2, w, color) => {
      if (color === 1) {
        const b = v2.rosa || (v2.rosa = new Float64Array(3));
        b[0] = 0.99765 * b[0] + w * 0.099046;
        b[1] = 0.963 * b[1] + w * 0.2965164;
        b[2] = 0.57 * b[2] + w * 1.0526913;
        return (b[0] + b[1] + b[2] + w * 0.1848) * 0.25;
      }
      v2.cafe = ((v2.cafe || 0) + 0.02 * w) / 1.02;
      return v2.cafe * 3.5;
    };
    let pila = [];
    let vozMono = null;
    let ultimoP = null;
    let vivoPedido = false;
    const mac = new Float64Array(MACROS);
    const prepararCapa = (c0, tajada = -1, nota = -1) => {
      const c = tajada < 0 && c0.var && c0.var[nota] ? { ...c0, ...c0.var[nota] } : c0;
      if (c.osc && typeof c.osc === "object") {
        const pan2 = Math.max(-1, Math.min(1, Number(c.pan) || 0));
        const ang2 = (pan2 + 1) * Math.PI / 4;
        const dibujadas = Math.round(Number(c.osc.forma) || 0) === 4 ? tablasDeFila(c.osc) : null;
        return {
          osc: true,
          forma: Math.max(0, Math.min(4, Math.round(Number(c.osc.forma) || 0))),
          // (la onda dibujada: sus tablas, y la que le toca a la nota —se elige con la altura—;
          // con una fila de ondas, las tablas de cada una, y las dos entre las que va la posición)
          tablas: dibujadas ? dibujadas[0] : null,
          fila: dibujadas && dibujadas.length > 1 ? dibujadas : null,
          tab: null,
          tab2: null,
          mz: 0,
          ancho: Math.max(0.05, Math.min(0.95, (Number(c.osc.ancho) || 50) / 100)),
          // (el ancho elegido; el de cada momento lo puede mover la matriz)
          ancho0: Math.max(0.05, Math.min(0.95, (Number(c.osc.ancho) || 50) / 100)),
          gL: 0.5 * dB(Number(c.gan) || 0) * Math.cos(ang2),
          gR: 0.5 * dB(Number(c.gan) || 0) * Math.sin(ang2),
          afinar: Number(c.afinar) || 0
        };
      }
      const mu = muestras.get(c.m);
      if (!mu || !mu.c.length || !mu.c[0].length) return null;
      const largo = mu.c[0].length;
      const s = (x) => Math.max(0, Math.min(largo - 1, Math.round((Number(x) || 0) * mu.fm)));
      const pan = Math.max(-1, Math.min(1, Number(c.pan) || 0));
      const ang = (pan + 1) * Math.PI / 4;
      const comun = {
        mu,
        gL: dB(Number(c.gan) || 0) * Math.cos(ang),
        gR: dB(Number(c.gan) || 0) * Math.sin(ang),
        afinar: Number(c.afinar) || 0
      };
      if (tajada >= 0) {
        const cortes = Array.isArray(c.cortes) ? c.cortes : [];
        if (tajada >= cortes.length) return null;
        const ini2 = s(cortes[tajada]);
        const finTodo = c.fin === void 0 || c.fin === null ? largo - 1 : s(c.fin);
        const fin2 = tajada + 1 < cortes.length ? Math.min(finTodo, s(cortes[tajada + 1])) : finTodo;
        if (fin2 - ini2 < 2) return null;
        return {
          ...comun,
          ini: ini2,
          lIni: fin2,
          lFin: fin2,
          fin: fin2,
          loop: false,
          alt: [false, false, false],
          cruce: 1,
          borde: Math.max(1, Math.min(Math.floor((fin2 - ini2) / 2), Math.round(BORDE_S * mu.fm)))
        };
      }
      const fin = c.fin === void 0 || c.fin === null ? largo - 1 : s(c.fin);
      const ini = Math.min(s(c.ini), fin);
      let lIni = c.lIni === void 0 || c.lIni === null ? ini : Math.max(ini, s(c.lIni));
      let lFin = c.lFin === void 0 || c.lFin === null ? fin : Math.min(fin, s(c.lFin));
      if (lFin < lIni) lFin = lIni;
      const loop = !!c.loop && lFin - lIni > 2;
      if (!loop) {
        lIni = Math.min(lIni, fin);
        lFin = Math.min(lFin, fin);
      }
      const alt = Array.isArray(c.alt) ? [c.alt[0] !== false, c.alt[1] !== false, c.alt[2] !== false] : [true, true, true];
      return {
        ...comun,
        ini,
        lIni,
        lFin,
        fin,
        loop,
        alt,
        cruce: Math.max(1, Math.min(Math.floor((lFin - lIni) / 2), Math.round(CRUCE_S * mu.fm))),
        borde: 0
      };
    };
    const leer = (canal, pos) => {
      const i = pos | 0;
      const f = pos - i;
      const a = canal[i];
      const b = i + 1 < canal.length ? canal[i + 1] : a;
      return a + (b - a) * f;
    };
    const cabeza = (c, canal, pos, enLoop) => {
      if (!enLoop && !c.borde) return leer(canal, pos);
      let x = leer(canal, pos);
      if (enLoop && pos >= c.lIni && pos < c.lFin && pos > c.lFin - c.cruce) {
        const a = (pos - (c.lFin - c.cruce)) / c.cruce;
        x = x * (1 - a) + leer(canal, pos - (c.lFin - c.lIni)) * a;
      }
      if (c.borde) {
        const d = Math.min(pos - c.ini, c.fin - pos);
        if (d < c.borde) x *= Math.max(0, d) / c.borde;
      }
      return x;
    };
    const parteDe = (c, pos) => pos < c.lIni ? 0 : pos < c.lFin ? 1 : 2;
    const saltarAlRelease = (cap) => {
      const c = cap.c;
      if (c.osc || !c.loop) return;
      const n = Math.max(1, Math.round(SALTO_S * fm));
      if (c.fin - c.lFin < Math.round(SALTO_S * c.mu.fm)) return;
      let algo = false;
      cap.sL = -1;
      cap.sR = -1;
      if (cap.viva && cap.pos < c.lFin) {
        cap.sL = cap.pos;
        cap.pos = c.lFin;
        algo = true;
      }
      if (cap.viva2 && cap.pos2 < c.lFin) {
        cap.sR = cap.pos2;
        cap.pos2 = c.lFin;
        algo = true;
      }
      if (!cap.sU) cap.sU = new Float64Array(UNI);
      for (let u = 0; u < UNI; u++) {
        cap.sU[u] = -1;
        if (cap.uV[u] && cap.uP[u] < c.lFin) {
          cap.sU[u] = cap.uP[u];
          cap.uP[u] = c.lFin;
          algo = true;
        }
      }
      if (algo) cap.sK = cap.sN = n;
    };
    const MAXL = 8192;
    const lineaS = () => ({ b: new Float32Array(MAXL), i: 0 });
    const leerS = (l, d) => {
      let q = l.i - Math.max(1, Math.min(MAXL - 2, d));
      if (q < 0) q += MAXL;
      const i0 = q | 0;
      const f = q - i0;
      return l.b[i0] * (1 - f) + l.b[i0 + 1 & MAXL - 1] * f;
    };
    const ponerS = (l, x) => {
      l.b[l.i] = x;
      l.i = l.i + 1 & MAXL - 1;
    };
    const CUERPO_F = [
      [280, 1100, 2700],
      [500, 1500, 3500],
      [180, 650, 2200]
    ];
    const nuevoMod = () => ({ fase: 0, ef: 0, rL: lineaS(), rR: lineaS(), bq: new Float64Array(24), co: new Float64Array(15), clave: "" });
    const coefCuerpo = (m, tipo, tam) => {
      const clave = `${tipo}|${tam}`;
      if (m.clave === clave) return;
      m.clave = clave;
      const F = CUERPO_F[Math.max(0, Math.min(2, tipo))];
      for (let k = 0; k < 3; k++) {
        const f = Math.min(0.45 * fm, F[k] / tam);
        const w = 2 * Math.PI * f / fm;
        const al = Math.sin(w) / (2 * 4);
        const a0 = 1 + al;
        m.co[5 * k] = al / a0;
        m.co[5 * k + 1] = 0;
        m.co[5 * k + 2] = -al / a0;
        m.co[5 * k + 3] = -2 * Math.cos(w) / a0;
        m.co[5 * k + 4] = (1 - al) / a0;
      }
    };
    const cuerpo = (m, x, canal) => {
      let s = 0;
      for (let k = 0; k < 3; k++) {
        const e = canal * 12 + k * 4;
        const c = 5 * k;
        const y = m.co[c] * x + m.co[c + 1] * m.bq[e] + m.co[c + 2] * m.bq[e + 1] - m.co[c + 3] * m.bq[e + 2] - m.co[c + 4] * m.bq[e + 3];
        m.bq[e + 1] = m.bq[e];
        m.bq[e] = x;
        m.bq[e + 3] = m.bq[e + 2];
        m.bq[e + 2] = y;
        s += y;
      }
      return s * 2;
    };
    const zonaDe = (nota) => {
      for (const z of zonas) if (nota >= z.baja && nota <= z.alta) return z;
      return null;
    };
    const envolvente = () => ({ fase: 0, t: 0, nivel: null, desde: 0 });
    const paso = (e, D, m) => {
      if (e.nivel === null) e.nivel = D.L[0];
      while (m > 0) {
        if (e.fase === 5) return e.nivel;
        if (e.fase === 3) return e.nivel = D.L[3];
        const T = Math.max(1, D.T[e.fase === 4 ? 3 : e.fase]);
        const a = e.fase === 4 ? e.desde : D.L[e.fase];
        const b = e.fase === 4 ? D.L[4] : D.L[e.fase + 1];
        const resta = T - e.t;
        if (m < resta) {
          e.t += m;
          e.nivel = a + (b - a) * e.t / T;
          return e.nivel;
        }
        m -= resta;
        e.nivel = b;
        e.t = 0;
        e.fase = e.fase === 4 ? 5 : e.fase + 1;
      }
      return e.nivel;
    };
    const soltar = (e) => {
      if (e.fase >= 4) return;
      e.desde = e.nivel === null ? 0 : e.nivel;
      e.fase = 4;
      e.t = 0;
    };
    function notaOnPoli(nota, vel, p) {
      const z = zonaDe(nota);
      if (!z) return;
      const tajadas = !!z.tajadas;
      const golpe = !!z.golpe || tajadas;
      if (golpe) {
        for (const v2 of voces) if (v2.nota === nota && !v2.ahogo) v2.ahogo = AHOGO_S * fm;
      }
      const capas = [];
      (z.capas || []).slice(0, 3).forEach((c, k) => {
        const pc = prepararCapa(c, tajadas ? nota - z.baja : -1, nota);
        if (!pc) return;
        capas.push({
          c: pc,
          k: k + 1,
          pos: pc.osc ? 0 : pc.ini,
          pos2: pc.osc ? 0 : pc.ini,
          viva: true,
          viva2: true,
          muerta: false,
          espera: Math.round(Math.max(0, val(p, `c${k + 1}ret`, 0)) / 1e3 * fm),
          eV: envolvente(),
          eF: envolvente(),
          eP: envolvente(),
          f: [0, 0, 0, 0],
          fG: 0,
          fK: 1,
          cuenta: 0,
          r: [0, 0, 0],
          m: null,
          lv: 0,
          dlv: 0,
          fin: false,
          // el unísono (solo osciladores): cuántas voces, la fase de cada una (repartidas, para que
          // no partan todas juntas), su razón de afinación y su paso por cada oreja
          uN: 1,
          uF: Float64Array.from({ length: UNI }, (_, u) => u * 0.6180339887 % 1),
          uRa: new Float64Array(UNI),
          uGL: new Float32Array(UNI),
          uGR: new Float32Array(UNI),
          uS: 1,
          // (en una capa de audio) dónde va cada cabeza del unísono y si sigue sonando
          uP: Float64Array.from({ length: UNI }, () => pc.osc ? 0 : pc.ini),
          uV: new Uint8Array(UNI).fill(1),
          // el paneo que le da la matriz a la capa
          mpOn: false,
          mpL: 1,
          mpR: 1,
          // el doblado de la fase (1: nada) y la modulación por la capa anterior (modo y cantidad)
          beE: 1,
          xm: 0,
          xK: 0,
          // el formante (1: nada) y el filtro 2 (su memoria y su corte)
          foF: 1,
          f2s: [0, 0, 0, 0],
          g2G: 0
        });
      });
      if (!capas.length) return;
      if (voces.length >= VOCES) {
        let vieja = voces[0];
        for (const v2 of voces) if (v2.orden < vieja.orden) vieja = v2;
        vieja.ahogo = vieja.ahogo || AHOGO_S * fm;
        if (voces.length >= VOCES + 8) voces.splice(voces.indexOf(vieja), 1);
      }
      const ve = Math.max(0, Math.min(127, vel));
      voces.push({
        nota,
        raiz: tajadas ? nota : Number(z.raiz) || 60,
        golpe,
        capas,
        vel: ve,
        velX: (ve - 64) / 63,
        tecX: Math.max(-2.5, Math.min(2.5, (nota - 60) / 24)),
        soltada: false,
        soltadaHecha: false,
        edad: 0,
        edadSuelta: -1,
        ahogo: 0,
        ahogoN: 1,
        entra: 0,
        entraN: 1,
        orden: orden++,
        subFase: 0,
        // para la matriz: la tecla de −1 a 1 (Do 4 al centro, cinco octavas a cada lado), el azar de la
        // nota y su aftertouch
        tecM: Math.max(-1, Math.min(1, (nota - 60) / 60)),
        azar: azarN(),
        presion: 0,
        // el portamento: cuántos semitonos le faltan para llegar a la nota, y en cuánto se acerca
        gl: 0,
        glT: 1
      });
      return voces[voces.length - 1];
    }
    function notaOn(nota, vel, p) {
      if (voces.every((v2) => v2.soltada || v2.ahogo)) pasoFase = 0;
      const modo = Math.round(val(p, "mono", 0));
      if (modo <= 0) {
        pila = [];
        vozMono = null;
        notaOnPoli(nota, vel, p);
        return;
      }
      ultimoP = p;
      pila = pila.filter((x) => x.nota !== nota);
      pila.push({ nota, vel });
      const porta = Math.max(0, val(p, "porta", 0));
      const glT = Math.max(1, porta / 1e3 * fm / 3);
      const vm = vozMono && voces.includes(vozMono) && !vozMono.ahogo ? vozMono : null;
      const lig = Math.round(val(p, "liga", 0));
      if (modo === 2 && vm && !vm.soltada && !vm.golpe && (lig === 2 || zonaDe(nota) === zonaDe(vm.nota))) {
        vm.gl = porta > 0 ? vm.gl + vm.nota - nota : 0;
        vm.glT = glT;
        vm.nota = nota;
        vm.tecM = Math.max(-1, Math.min(1, (nota - 60) / 60));
        return;
      }
      const desdeNota = vm ? vm.nota + vm.gl : null;
      const ligar = modo === 2 && vm && !vm.soltada && !vm.golpe && lig === 1;
      const ligaS = Math.max(5e-3, val(p, "ligaT", 40) / 1e3);
      if (vm) vm.ahogo = vm.ahogo || (ligar ? ligaS : AHOGO_S) * fm;
      const nueva = notaOnPoli(nota, vel, p);
      if (!nueva) return;
      if (ligar) {
        nueva.entra = ligaS * fm;
        nueva.entraN = 0;
        nueva.edad = vm.edad;
        for (const cap of nueva.capas) {
          const c = cap.c;
          if (c.osc || !c.loop) continue;
          cap.pos = cap.pos2 = c.lIni;
          cap.uP.fill(c.lIni);
        }
      }
      nueva.gl = desdeNota !== null && porta > 0 ? desdeNota - nota : 0;
      nueva.glT = glT;
      vozMono = nueva;
    }
    function notaOff(nota) {
      if (pila.length || vozMono) {
        const antes = pila.length;
        pila = pila.filter((x) => x.nota !== nota);
        if (vozMono && voces.includes(vozMono) && vozMono.nota === nota && !vozMono.soltada) {
          if (pila.length && ultimoP) {
            const x = pila[pila.length - 1];
            notaOn(x.nota, x.vel, ultimoP);
            return;
          }
          if (!vozMono.golpe) vozMono.soltada = true;
          return;
        }
        if (antes !== pila.length) return;
      }
      for (const v2 of voces) if (v2.nota === nota && !v2.golpe && !v2.soltada) v2.soltada = true;
    }
    function callar() {
      for (const v2 of voces) v2.ahogo = v2.ahogo || AHOGO_S * fm;
      if (fx) fx.callar();
    }
    const forma = (k, ph, l) => {
      if (k === 0) return Math.sin(2 * Math.PI * ph);
      if (k === 1) return 1 - 4 * Math.abs(ph - 0.5);
      if (k === 2) return ph < 0.5 ? 1 : -1;
      if (k === 3) return 2 * ph - 1;
      return l.azar;
    };
    const CLAVES = ["osy", "ose", "opo", "ope", "uvo", "uaf", "uan", "zcu", "zmo", "ztr", "obe", "xmo", "xmi", "ofo", "f2t", "f2m", "f2c", "f2r", "f2i", "f2b", "mhm", "mhi", "mhz", "mrm", "mrf", "mrz", "mcm", "mct", "mcy", "niv", "afi", "vat", "val", "vdt", "vbp", "vst", "vsl", "vrt", "vvs", "vvt", "vkt", "ft", "fc", "fr", "fi", "fl0", "fat", "fal", "fdt", "fbp", "fst", "fsl", "frt", "frl", "fvi", "fvt", "fkc", "fkt", "pi", "pl0", "pat", "pal", "pdt", "prt", "prl", "pvi", "pvt"];
    for (const pre of ["vvp", "vkp", "fvp", "fkp"]) for (const L of "ADSR") CLAVES.push(pre + L);
    const DEFECTO = {};
    for (const q of PARAMS) if (q.id.startsWith("c1")) DEFECTO[q.id.slice(2)] = q.defecto;
    const IDS = [1, 2, 3].map((k) => CLAVES.map((c) => [c, `c${k}${c}`]));
    const LEIDAS = [{}, {}, {}];
    const VERSION = [NaN, NaN, NaN];
    const leerCapa = (p, k) => {
      const o = LEIDAS[k - 1];
      if (p._v !== void 0 && VERSION[k - 1] === p._v && o.firma !== void 0) return o;
      VERSION[k - 1] = p._v;
      for (const [c, id] of IDS[k - 1]) o[c] = p[id] === void 0 ? DEFECTO[c] : p[id];
      o.firma = firmaDe(o);
      o.ganBase = dB(o.niv);
      o.ftipo = Math.round(o.ft);
      o.fK = 1 / (0.5 * Math.pow(40, Math.max(0, Math.min(100, o.fr)) / 100));
      o.f2tipo = Math.round(o.f2t);
      o.f2K = 1 / (0.5 * Math.pow(40, Math.max(0, Math.min(100, o.f2r)) / 100));
      return o;
    };
    const ms = (x) => Math.max(1, x / 1e3 * fm);
    const firmaDe = (g) => {
      let f = g.vvt + g.vkt * 101 + g.fvt * 10201 + g.fkt * 1030301 + g.pvt * 104060401;
      let b = 1;
      for (const pre of ["vvp", "vkp", "fvp", "fkp"]) for (const L of "ADSR") {
        f += Math.round(g[pre + L]) * b * 1e-6;
        b *= 3;
      }
      return f;
    };
    const describir = (v2, cap, g, g3) => {
      let d = cap.d;
      if (!d) {
        d = cap.d = {
          vol: { T: [1, 1, 1, 1], L: [0, 0, 0, 0, 0] },
          fil: { T: [1, 1, 1, 1], L: [0, 0, 0, 0, 0], int: 0 },
          alt: { T: [1, 1, 1, 1], L: [0, 0, 0, 0, 0], int: 0 },
          tv: [1, 1, 1, 1],
          tf: [1, 1, 1, 1],
          pt: 1,
          firma: NaN,
          hayMod: false,
          f2t: 0,
          f2b: 0,
          f2ser: true
        };
      }
      if (d.firma !== g.firma) {
        d.firma = g.firma;
        for (let w = 0; w < 4; w++) {
          const L = "ADSR"[w];
          d.tv[w] = porTiempo(g["vvp" + L], g.vvt / 100, v2.velX) * porTiempo(g["vkp" + L], g.vkt / 100, v2.tecX);
          d.tf[w] = porTiempo(g["fvp" + L], g.fvt / 100, v2.velX) * porTiempo(g["fkp" + L], g.fkt / 100, v2.tecX);
        }
        d.pt = Math.pow(2, g.pvt / 100 * v2.velX * 3);
      }
      const [fa, fd, fr] = g3;
      const V = d.vol;
      V.T[0] = ms(g.vat) * fa * d.tv[0];
      V.T[1] = ms(g.vdt) * fd * d.tv[1];
      V.T[2] = ms(g.vst) * fd * d.tv[2];
      V.T[3] = ms(g.vrt) * fr * d.tv[3];
      V.L[1] = g.val / 100;
      V.L[2] = g.vbp / 100;
      V.L[3] = v2.golpe && cap.c.osc ? 0 : g.vsl / 100;
      d.g = g;
      d.hayMod = g.mhm > 0 || g.mrm > 0 || g.mcm > 0;
      d.f2t = g.f2tipo;
      d.f2b = Math.max(0, Math.min(1, g.f2b / 100));
      d.f2ser = g.f2m < 0.5;
      const F = d.fil;
      F.T[0] = ms(g.fat) * fa * d.tf[0];
      F.T[1] = ms(g.fdt) * fd * d.tf[1];
      F.T[2] = ms(g.fst) * fd * d.tf[2];
      F.T[3] = ms(g.frt) * fr * d.tf[3];
      F.L[0] = g.fl0 / 100;
      F.L[1] = g.fal / 100;
      F.L[2] = g.fbp / 100;
      F.L[3] = g.fsl / 100;
      F.L[4] = g.frl / 100;
      F.int = g.fi * (1 + g.fvi / 100 * v2.velX);
      const A = d.alt;
      A.T[0] = ms(g.pat) * fa * d.pt;
      A.T[1] = ms(g.pdt) * fd * d.pt;
      A.T[2] = 1;
      A.T[3] = ms(g.prt) * fr * d.pt;
      A.L[0] = g.pl0 / 100;
      A.L[1] = g.pal / 100;
      A.L[4] = g.prl / 100;
      A.int = g.pi * (1 + g.pvi / 100 * v2.velX);
      const sens = Math.max(0, Math.min(1, g.vvs / 100));
      d.gan = g.ganBase * (1 - sens + sens * v2.vel / 127);
      d.afi = g.afi;
      d.ftipo = g.ftipo;
      d.corte = g.fkc ? g.fc * Math.pow(2, g.fkc / 100 * (v2.nota - 60) / 12) : g.fc;
      d.fK = g.fK;
      return d;
    };
    const S = [null, null, null, null];
    const DS = [];
    function procesar(sL, sR, desde, hasta, p) {
      const n = hasta - desde;
      if (n <= 0) return;
      if (mVol.length < n) {
        mVol = new Float32Array(n);
        mVk = [new Float32Array(n), new Float32Array(n)];
        mFil = new Float32Array(n);
        mDis = new Float32Array(n);
        mPan = new Float32Array(n);
        mSyn = new Float32Array(n);
        mOnd = new Float32Array(n);
        mV1 = new Float32Array(n);
        mV2 = new Float32Array(n);
        mPa = new Float32Array(n);
      }
      const vol = dB(val(p, "vol", 0));
      const afinar = val(p, "afinar", 0);
      const doblezSt = doblez * rangoDoblez;
      const g3 = [Math.pow(2, val(p, "gat", 0) / 12.5), Math.pow(2, val(p, "gdt", 0) / 12.5), Math.pow(2, val(p, "grt", 0) / 12.5)];
      const ruido = Math.pow(Math.max(0, val(p, "ruido", 0)) / 100, 2) * 0.5;
      const desaf = Math.max(0, val(p, "desaf", 0));
      const sub = Math.max(0, val(p, "sub", 0)) / 100 * 0.6;
      const subOct = Math.round(val(p, "subOct", 0)) === 1 ? 2 : 1;
      const subCuadrada = Math.round(val(p, "subForma", 0)) === 1;
      const rutas = [];
      const lfoUsado = [false, false];
      let pasosUsado = false;
      for (const [iF, iD, iK, iC] of IDS_M) {
        const f = Math.round(val(p, iF, 0));
        const cant = val(p, iC, 0) / 100;
        const de = Math.round(val(p, iD, 0));
        if (f <= 0 || f >= FUENTES_M.length || !cant || de < 0 || de >= DESTINOS_M.length) continue;
        rutas.push({ f, d: de, k: Math.round(val(p, iK, 0)), c: cant });
        if (f === 1) lfoUsado[0] = true;
        if (f === 2) lfoUsado[1] = true;
        if (f === 15) pasosUsado = true;
      }
      const hayRutas = rutas.length > 0;
      if (hayRutas) for (let k = 0; k < MACROS; k++) mac[k] = Math.max(0, Math.min(100, val(p, IDS_MAC[k], 0))) / 100;
      const porRitmo = [1, 1];
      for (const ru of rutas) {
        if (ru.d !== 9 && ru.d !== 10) continue;
        const x = ru.f === 1 || ru.f === 2 ? forma(Math.round(val(p, `l${ru.f}f`, 0)), lfo[ru.f - 1].fase, lfo[ru.f - 1]) : ru.f === 9 ? rueda : ru.f === 10 ? presionCanal : ru.f === 15 ? pasoVal : ru.f >= 11 ? mac[ru.f - 11] : null;
        if (x !== null) porRitmo[ru.d - 9] *= Math.pow(2, ru.c * x * 3);
      }
      let altSt = 0;
      mVol.fill(1, 0, n);
      mFil.fill(0, 0, n);
      mDis.fill(0, 0, n);
      mPan.fill(0, 0, n);
      mSyn.fill(0, 0, n);
      mOnd.fill(0, 0, n);
      let hayPan = false;
      for (let k = 0; k < 2; k++) {
        const pre = `l${k + 1}`;
        pnK[k] = false;
        volK[k] = false;
        altK[k] = 0;
        const prof = Math.max(0, Math.min(100, val(p, `${pre}p`, 0))) / 100;
        const l = lfo[k];
        const ritmo = Math.max(0, val(p, `${pre}v`, 2)) * porRitmo[k] / fm;
        if (prof <= 0 && !lfoUsado[k]) {
          l.fase = (l.fase + ritmo * n) % 1;
          continue;
        }
        const fo = Math.round(val(p, `${pre}f`, 0));
        const de = Math.round(val(p, `${pre}d`, 0));
        eK[k] = Math.max(0, val(p, `${pre}e`, 0)) / 1e3 * fm;
        sK[k] = Math.max(0, val(p, `${pre}s`, 0)) / 1e3 * fm;
        tK[k] = Math.max(0, val(p, `${pre}t`, 0)) / 1e3 * fm;
        hK[k] = Math.max(0, val(p, `${pre}h`, 0)) / 1e3 * fm;
        const pn = (de === 0 || de === 1) && (eK[k] > 0 || sK[k] > 0 || tK[k] > 0);
        pnK[k] = pn;
        volK[k] = pn && de === 1;
        if (de === 0) {
          const a = forma(fo, l.fase, l) * 12 * prof * prof;
          if (pn) altK[k] = a;
          else altSt += a;
        }
        if (de === 4 && prof > 0) hayPan = true;
        const mV = lfoUsado[k] ? k === 0 ? mV1 : mV2 : null;
        for (let i = 0; i < n; i++) {
          const x = forma(fo, l.fase, l);
          if (mV) mV[i] = x;
          if (de === 1) {
            if (pn) mVk[k][i] = prof * (1 - x) / 2;
            else mVol[i] *= 1 - prof * (1 - x) / 2;
          } else if (de === 2) mFil[i] += x * prof * 4;
          else if (de === 3) mDis[i] += x * prof * 24;
          else if (de === 4) mPan[i] += x * prof;
          else if (de === 5) mSyn[i] += x * prof * 8;
          else if (de === 6) mOnd[i] += x * prof;
          l.fase += ritmo;
          if (l.fase >= 1) {
            l.fase -= 1;
            l.azar = azar();
          }
        }
      }
      if (pasosUsado) {
        const dur = DUR_PASOS[Math.max(0, Math.min(DUR_PASOS.length - 1, Math.round(val(p, "pav", 2))))];
        const largo = Math.max(1, Math.min(16, Math.round(val(p, "pal", 16))));
        const porMuestra = tempoBpm / 60 / dur / fm;
        const suav = Math.max(0, Math.min(100, val(p, "pas", 0))) / 100;
        const coef = suav > 0 ? Math.exp(-1 / (suav * fm * 60 * dur / tempoBpm / 2)) : 0;
        for (let k = 0; k < 16; k++) pasos[k] = Math.max(0, Math.min(100, val(p, IDS_PA[k], 0))) / 100;
        if (pasoFase >= largo) pasoFase = pasoFase % largo;
        for (let i = 0; i < n; i++) {
          const meta = pasos[Math.floor(pasoFase)];
          pasoVal = coef ? meta + (pasoVal - meta) * coef : meta;
          mPa[i] = pasoVal;
          pasoFase += porMuestra;
          if (pasoFase >= largo) pasoFase -= largo;
        }
      }
      S[1] = leerCapa(p, 1);
      S[2] = leerCapa(p, 2);
      S[3] = leerCapa(p, 3);
      const ruidoColor = Math.round(val(p, "ruidoColor", 0));
      const dA = Math.pow(2, -desaf / 2400);
      const dB2 = Math.pow(2, desaf / 2400);
      for (let kv = voces.length - 1; kv >= 0; kv--) {
        const v2 = voces[kv];
        if (v2.soltada && !v2.golpe && !v2.soltadaHecha) {
          v2.soltadaHecha = true;
          v2.edadSuelta = v2.edad;
          for (const cap of v2.capas) {
            soltar(cap.eV);
            soltar(cap.eF);
            soltar(cap.eP);
            saltarAlRelease(cap);
          }
        }
        const f0 = fV(v2, 0);
        const f1 = fV(v2, 1);
        const altVoz = altK[0] * f0 + altK[1] * f1;
        v2.edad += n;
        const ds = DS;
        for (let q = 0; q < v2.capas.length; q++) ds[q] = describir(v2, v2.capas[q], S[v2.capas[q].k], g3);
        if (v2.gl) {
          v2.gl *= Math.exp(-n / v2.glT);
          if (Math.abs(v2.gl) < 1e-3) v2.gl = 0;
        }
        const subPaso = 440 * Math.pow(2, (v2.nota - 69 - 12 * subOct + afinar + altSt + altVoz) / 12) / fm;
        const primera = v2.capas.findIndex((x) => !x.muerta);
        let terminada = false;
        for (let j = 0; j < n; j++) {
          const i = desde + j;
          let ah = 1;
          if (v2.ahogo) {
            v2.ahogoN -= 1 / Math.max(1, v2.ahogo);
            if (v2.ahogoN <= 0) {
              terminada = true;
              break;
            }
            ah = v2.ahogoN;
          }
          if (v2.entra) {
            v2.entraN += 1 / v2.entra;
            if (v2.entraN >= 1) {
              v2.entraN = 1;
              v2.entra = 0;
            }
            ah *= v2.entraN;
          }
          let oL = 0;
          let oR = 0;
          let vivas = 0;
          let anL = 0;
          let anR = 0;
          for (let q = 0; q < v2.capas.length; q++) {
            const cap = v2.capas[q];
            const mL = anL;
            const mR = anR;
            anL = 0;
            anR = 0;
            if (cap.muerta) continue;
            vivas++;
            if (cap.espera > 0) {
              cap.espera--;
              continue;
            }
            const d = ds[q];
            const c = cap.c;
            if (cap.cuenta-- <= 0) {
              cap.cuenta = CADA - 1;
              const meta = paso(cap.eV, d.vol, CADA);
              const lf = paso(cap.eF, d.fil, CADA);
              const lp = paso(cap.eP, d.alt, CADA);
              let rAlt = 0;
              let rGan = 1;
              let rPan = 0;
              let rCor = 0;
              let rRes = 0;
              let rSyn = 0;
              let rPos = 0;
              let rUni = 0;
              let rAnc = 0;
              let rMo = 0;
              let rTr = 0;
              let rXm = 0;
              let rBe = 0;
              let rC2 = 0;
              let rFo = 0;
              if (hayRutas) {
                for (let w = 0; w < rutas.length; w++) {
                  const ru = rutas[w];
                  if (ru.d === 9 || ru.d === 10 || ru.k && ru.k !== cap.k) continue;
                  const f = ru.f;
                  const x = f === 1 ? mV1[j] : f === 2 ? mV2[j] : f === 3 ? meta : f === 4 ? lf : f === 5 ? lp : f === 6 ? v2.vel / 127 : f === 7 ? v2.tecM : f === 8 ? v2.azar : f === 9 ? rueda : f === 10 ? Math.max(presionCanal, v2.presion) : f === 15 ? mPa[j] : mac[f - 11];
                  const a = ru.c * x;
                  if (ru.d === 0) rAlt += a * 12;
                  else if (ru.d === 1) rGan += a;
                  else if (ru.d === 2) rPan += a;
                  else if (ru.d === 3) rCor += a * 6;
                  else if (ru.d === 4) rRes += a * 100;
                  else if (ru.d === 5) rSyn += a * 8;
                  else if (ru.d === 6) rPos += a;
                  else if (ru.d === 7) rUni += a * 100;
                  else if (ru.d === 8) rAnc += a * 0.45;
                  else if (ru.d === 11) rMo += a;
                  else if (ru.d === 12) rTr += a;
                  else if (ru.d === 13) rXm += a;
                  else if (ru.d === 14) rBe += a;
                  else if (ru.d === 15) rC2 += a * 6;
                  else rFo += a;
                }
              }
              if (rPan !== 0) {
                const a = (Math.max(-1, Math.min(1, rPan)) + 1) * Math.PI / 4;
                cap.mpL = Math.cos(a) * Math.SQRT2;
                cap.mpR = Math.sin(a) * Math.SQRT2;
                cap.mpOn = true;
              } else cap.mpOn = false;
              cap.dlv = ((hayRutas ? meta * Math.max(0, rGan) : meta) - cap.lv) / CADA;
              cap.xm = Math.round(d.g.xmo);
              cap.xK = Math.max(0, Math.min(1, d.g.xmi / 100 + rXm));
              if (cap.eV.fase === 5 || cap.eV.fase === 3 && d.vol.L[3] <= 0) cap.fin = true;
              else if (cap.fin) cap.fin = false;
              const st = afinar + altSt + altVoz + d.afi + d.alt.int * lp + rAlt + v2.gl + doblezSt;
              if (c.osc) {
                const sa = v2.nota - 69 + c.afinar + st;
                if (cap.fKey !== sa) {
                  cap.fKey = sa;
                  cap.fVal = 440 * Math.pow(2, sa / 12) / fm;
                }
                const f = cap.fVal;
                cap.r[0] = cap.r[1] = cap.r[2] = f;
                if (rAnc !== 0 || c.ancho !== c.ancho0) c.ancho = Math.max(0.05, Math.min(0.95, c.ancho0 + rAnc));
                const be = Math.max(-1, Math.min(1, d.g.obe / 100 + rBe));
                cap.beE = be ? Math.pow(4, -be) : 1;
                const fo = Math.max(0, Math.min(1, d.g.ofo / 100 + rFo));
                cap.foF = fo ? Math.pow(2, fo * 3) : 1;
                cap.fN = f * fm;
                const sy = Math.max(1, Math.min(16, d.g.osy + d.g.ose * lp + mSyn[j] + rSyn));
                cap.sy = sy > 1.0005 ? sy : 1;
                const ua = unisono(cap, d.g, rUni);
                const alto = ua > 0 ? ua : dB2;
                if (c.fila) {
                  const W2 = c.fila.length - 1;
                  const po = Math.max(0, Math.min(1, d.g.opo / 100 + d.g.ope / 100 * lp + mOnd[j] + rPos)) * W2;
                  const i0 = Math.min(W2 - 1, Math.floor(po));
                  c.tab = tablaPara(c.fila[i0], f * alto * cap.sy * cap.foF);
                  c.tab2 = tablaPara(c.fila[i0 + 1], f * alto * cap.sy * cap.foF);
                  c.mz = po - i0;
                  cap.vPo = W2 > 0 ? po / W2 : 0;
                } else if (c.tablas) c.tab = tablaPara(c.tablas, f * alto * cap.sy * cap.foF);
                cap.syJ = cap.sy > 1 ? cruda(c, 0) - cruda(c, cap.sy - Math.floor(cap.sy)) : 0;
                cap.simple = (cap.beE === 1 || !cap.beE) && !(cap.foF > 1) && !(cap.sy > 1);
              } else {
                const base = c.mu.fm / fm;
                const conNota = Math.pow(2, (v2.nota - v2.raiz + c.afinar + st) / 12);
                const sinNota = Math.pow(2, (c.afinar + st) / 12);
                for (let w = 0; w < 3; w++) cap.r[w] = base * (c.alt[w] ? conNota : sinNota);
                cap.fN = 440 * Math.pow(2, (v2.nota - 69 + c.afinar + st) / 12);
                unisono(cap, d.g, rUni);
              }
              if (d.g.f2tipo > 0) {
                const f2 = Math.min(0.45 * fm, Math.max(20, d.g.f2c * Math.pow(2, d.g.f2i * lf + rC2)));
                cap.g2G = Math.tan(Math.PI * f2 / fm);
              }
              if (d.ftipo === 4) {
                const sh = d.corte * Math.pow(2, d.fil.int * lf + mFil[j] + rCor) / Z.REF;
                const qm = Math.pow(2, (Math.max(0, Math.min(100, d.g.fr + rRes)) - 10) / 45);
                const mo = Math.max(0, Math.min(1, d.g.zmo / 100 + rMo));
                const tr = Math.max(0, Math.min(1, d.g.ztr / 100 + rTr));
                Z.coefs(cap.z || (cap.z = Z.nuevo()), Math.round(d.g.zcu), mo, tr, sh, qm, fm);
              } else if (d.ftipo > 0) {
                const f = Math.min(0.45 * fm, Math.max(20, d.corte * Math.pow(2, d.fil.int * lf + mFil[j] + rCor)));
                cap.fG = Math.tan(Math.PI * f / fm);
                cap.fK = rRes !== 0 ? 1 / (0.5 * Math.pow(40, Math.max(0, Math.min(100, d.g.fr + rRes)) / 100)) : d.fK;
              }
              if (vivoPedido) {
                cap.vFc = d.corte * Math.pow(2, d.fil.int * lf + mFil[j] + rCor);
                cap.vFr = d.g.fr + rRes;
                cap.vMo = Math.max(0, Math.min(1, d.g.zmo / 100 + rMo));
                cap.vTr = Math.max(0, Math.min(1, d.g.ztr / 100 + rTr));
                cap.vF2 = d.g.f2c * Math.pow(2, d.g.f2i * lf + rC2);
              }
            }
            let xL = 0;
            let xR = 0;
            const fmF = cap.xm === 2 && cap.xK ? cap.xK * (mL + mR) * 1.5 : 0;
            if (c.osc && cap.uN > 1) {
              const directo = cap.simple && !fmF;
              for (let u = 0; u < cap.uN; u++) {
                const pu = cap.r[0] * cap.uRa[u];
                const x = (directo ? onda(c, cap.uF[u], pu) : oscilar(cap, fmF ? frac(cap.uF[u] + fmF) : cap.uF[u], pu)) * cap.uS;
                xL += x * cap.uGL[u];
                xR += x * cap.uGR[u];
                cap.uF[u] += pu;
                if (cap.uF[u] >= 1) cap.uF[u] -= 1;
              }
              xL *= c.gL;
              xR *= c.gR;
            } else if (c.osc) {
              const pa = cap.r[0] * dA;
              const pb = cap.r[0] * dB2;
              if (cap.simple && !fmF) {
                xL = onda(c, cap.pos, pa) * c.gL;
                xR = onda(c, cap.pos2, pb) * c.gR;
              } else {
                xL = oscilar(cap, fmF ? frac(cap.pos + fmF) : cap.pos, pa) * c.gL;
                xR = oscilar(cap, fmF ? frac(cap.pos2 + fmF) : cap.pos2, pb) * c.gR;
              }
              cap.pos += pa;
              if (cap.pos >= 1) cap.pos -= 1;
              cap.pos2 += pb;
              if (cap.pos2 >= 1) cap.pos2 -= 1;
            } else if (cap.uN > 1) {
              const enLoop = c.loop && !v2.golpe && !v2.soltada;
              const L = c.mu.c[0];
              const R = c.mu.c[1] || L;
              let cabezas = 0;
              const sa = cap.sK > 0 ? cap.sK / cap.sN : 0;
              const sgo = Math.sin(1.5707963267948966 * sa);
              const sgn = Math.cos(1.5707963267948966 * sa);
              for (let u = 0; u < cap.uN; u++) {
                if (!cap.uV[u]) continue;
                let ps = cap.uP[u];
                let x = (R === L ? cabeza(c, L, ps, enLoop) : 0.5 * (cabeza(c, L, ps, enLoop) + cabeza(c, R, ps, enLoop))) * cap.uS;
                if (sa && cap.sU[u] >= 0) {
                  let po = cap.sU[u];
                  const xo = (R === L ? cabeza(c, L, po, true) : 0.5 * (cabeza(c, L, po, true) + cabeza(c, R, po, true))) * cap.uS;
                  x = x * sgn + xo * sgo;
                  po += cap.r[parteDe(c, po)] * cap.uRa[u];
                  if (po >= c.lFin) po -= c.lFin - c.lIni;
                  cap.sU[u] = po;
                }
                xL += x * cap.uGL[u];
                xR += x * cap.uGR[u];
                ps += cap.r[parteDe(c, ps)] * cap.uRa[u];
                if (enLoop && ps >= c.lFin) ps -= c.lFin - c.lIni;
                if (ps >= c.fin) cap.uV[u] = 0;
                cap.uP[u] = ps;
                cabezas++;
              }
              if (sa) cap.sK--;
              xL *= c.gL;
              xR *= c.gR;
              if (!cabezas) cap.muerta = true;
            } else {
              const enLoop = c.loop && !v2.golpe && !v2.soltada;
              const L = c.mu.c[0];
              const R = c.mu.c[1] || L;
              if (cap.viva) {
                xL = cabeza(c, L, cap.pos, enLoop) * c.gL;
                cap.pos += cap.r[parteDe(c, cap.pos)] * dA;
                if (enLoop && cap.pos >= c.lFin) cap.pos -= c.lFin - c.lIni;
                if (cap.pos >= c.fin) cap.viva = false;
              }
              if (cap.viva2) {
                xR = cabeza(c, R, cap.pos2, enLoop) * c.gR;
                cap.pos2 += cap.r[parteDe(c, cap.pos2)] * dB2;
                if (enLoop && cap.pos2 >= c.lFin) cap.pos2 -= c.lFin - c.lIni;
                if (cap.pos2 >= c.fin) cap.viva2 = false;
              }
              if (cap.sK > 0) {
                const sa = cap.sK / cap.sN;
                const sgo = Math.sin(1.5707963267948966 * sa);
                const sgn = Math.cos(1.5707963267948966 * sa);
                if (cap.sL >= 0) {
                  xL = xL * sgn + cabeza(c, L, cap.sL, true) * c.gL * sgo;
                  cap.sL += cap.r[parteDe(c, cap.sL)] * dA;
                  if (cap.sL >= c.lFin) cap.sL -= c.lFin - c.lIni;
                }
                if (cap.sR >= 0) {
                  xR = xR * sgn + cabeza(c, R, cap.sR, true) * c.gR * sgo;
                  cap.sR += cap.r[parteDe(c, cap.sR)] * dB2;
                  if (cap.sR >= c.lFin) cap.sR -= c.lFin - c.lIni;
                }
                cap.sK--;
              }
              if (!cap.viva && !cap.viva2) cap.muerta = true;
            }
            if (cap.xm === 1 && cap.xK) {
              const k = cap.xK;
              xL *= 1 - k + k * mL * 2;
              xR *= 1 - k + k * mR * 2;
            }
            if (q === primera) {
              if (ruido > 0) {
                let r = azar();
                if (ruidoColor) r = colorear(v2, r, ruidoColor);
                r *= ruido;
                xL += r;
                xR += r;
              }
              if (sub > 0) {
                const s = (subCuadrada ? v2.subFase < 0.5 ? 0.7 : -0.7 : Math.sin(2 * Math.PI * v2.subFase)) * sub;
                xL += s;
                xR += s;
                v2.subFase += subPaso;
                if (v2.subFase >= 1) v2.subFase -= 1;
              }
            }
            if (d.hayMod) {
              const g = d.g;
              const m = cap.m || (cap.m = nuevoMod());
              const fN = cap.fN || 440;
              if (g.mhm > 0) {
                const x = 0.5 * (xL + xR);
                m.ef = 0.995 * m.ef + 5e-3 * Math.abs(x);
                m.fase += fN * g.mhz / fm;
                if (m.fase >= 1) m.fase -= Math.floor(m.fase);
                const y = Math.sin(2 * Math.PI * m.fase + g.mhi / 100 * 4 * x) * m.ef * 2;
                const k = g.mhm / 100;
                xL = xL * (1 - k) + y * k;
                xR = xR * (1 - k) + y * k;
              }
              if (g.mrm > 0) {
                const dl = fm / Math.max(20, fN * g.mrz);
                const fb = g.mrf / 100;
                const yL = xL + fb * leerS(m.rL, dl);
                const yR = xR + fb * leerS(m.rR, dl);
                ponerS(m.rL, yL);
                ponerS(m.rR, yR);
                const k = g.mrm / 100;
                xL = xL * (1 - k) + yL * k * (1 - fb);
                xR = xR * (1 - k) + yR * k * (1 - fb);
              }
              if (g.mcm > 0) {
                coefCuerpo(m, Math.round(g.mcy), g.mct);
                const k = g.mcm / 100;
                xL = xL * (1 - k) + cuerpo(m, xL, 0) * k;
                xR = xR * (1 - k) + cuerpo(m, xR, 1) * k;
              }
            }
            const x0L = xL;
            const x0R = xR;
            if (d.ftipo === 4) {
              const z = cap.z;
              Z.pasar2(z, xL, xR);
              xL = z.oL;
              xR = z.oR;
            } else if (d.ftipo > 0) {
              const gg = cap.fG;
              const kk = cap.fK;
              const a1 = 1 / (1 + gg * (gg + kk));
              const a2 = gg * a1;
              const a3 = gg * a2;
              const s = cap.f;
              for (let o = 0; o < 2; o++) {
                const x = o === 0 ? xL : xR;
                const v3 = x - s[2 * o + 1];
                const v1 = a1 * s[2 * o] + a2 * v3;
                const v22 = s[2 * o + 1] + a2 * s[2 * o] + a3 * v3;
                s[2 * o] = 2 * v1 - s[2 * o];
                s[2 * o + 1] = 2 * v22 - s[2 * o + 1];
                const y = d.ftipo === 1 ? v22 : d.ftipo === 2 ? x - kk * v1 - v22 : v1;
                if (o === 0) xL = y;
                else xR = y;
              }
            }
            if (d.f2t > 0) {
              const ser = d.f2ser;
              const b = d.f2b;
              const yL = svf(cap.f2s, 0, ser ? xL : x0L, cap.g2G, d.g.f2K, d.f2t);
              const yR = svf(cap.f2s, 2, ser ? xR : x0R, cap.g2G, d.g.f2K, d.f2t);
              xL = xL * (1 - b) + yL * b;
              xR = xR * (1 - b) + yR * b;
            }
            if (cap.mpOn) {
              xL *= cap.mpL;
              xR *= cap.mpR;
            }
            cap.lv += cap.dlv;
            const gc = cap.lv * d.gan;
            oL += xL * gc;
            oR += xR * gc;
            anL = xL * cap.lv;
            anR = xR * cap.lv;
            if (cap.fin && cap.cuenta === 0) cap.muerta = true;
          }
          if (!vivas) {
            terminada = true;
            break;
          }
          let gL = vol * mVol[j] * ah * (volK[0] ? 1 - f0 * mVk[0][j] : 1) * (volK[1] ? 1 - f1 * mVk[1][j] : 1);
          let gR = gL;
          if (hayPan) {
            const a = (Math.max(-1, Math.min(1, mPan[j])) + 1) * Math.PI / 4;
            gL *= Math.cos(a) * Math.SQRT2;
            gR *= Math.sin(a) * Math.SQRT2;
          }
          sL[i] += oL * gL;
          sR[i] += oR * gR;
        }
        if (terminada || v2.capas.every((x) => x.muerta)) voces.splice(kv, 1);
      }
      const dist = val(p, "dist", 0);
      const mez = Math.max(0, Math.min(100, val(p, "dmez", 100))) / 100;
      if (mez > 0 && (dist > 0 || mDis.some((x, j) => j < n && x !== 0))) {
        for (let j = 0; j < n; j++) {
          const dd = dist + mDis[j];
          if (dd <= 0) continue;
          const g = dB(dd);
          const comp = 1 / Math.sqrt(g);
          const i = desde + j;
          sL[i] = sL[i] * (1 - mez) + Math.tanh(g * sL[i]) * comp * mez;
          sR[i] = sR[i] * (1 - mez) + Math.tanh(g * sR[i]) * comp * mez;
        }
      }
      if (fx) fx.procesar(sL, sR, desde, hasta, p);
    }
    return {
      ponerMuestra(m, canales, fmMuestra) {
        muestras.set(m, { c: canales, fm: fmMuestra || fm });
      },
      quitarMuestra(m) {
        muestras.delete(m);
      },
      ponerInstrumento(def) {
        zonas = Array.isArray(def && def.zonas) ? def.zonas.filter((z) => z && Array.isArray(z.capas)) : [];
      },
      notaOn,
      notaOff,
      callar,
      procesar,
      cuantasVoces: () => voces.length,
      // EN VIVO (2026-11-30): de la voz más nueva, por capa, el filtro como está ahora (corte,
      // resonancia, morph, transformación y corte del 2) y en qué lugar de la fila de ondas va (−1: sin
      // fila). Solo se anota mientras alguien lo pida.
      pedirVivo(si) {
        vivoPedido = !!si;
      },
      vivo() {
        let v2 = null;
        for (const x of voces) if (!x.ahogo && (!v2 || x.orden > v2.orden)) v2 = x;
        if (!v2) return null;
        const out = [null, null, null];
        for (const cap of v2.capas) if (cap.vFc !== void 0 && !cap.muerta) out[cap.k - 1] = { fc: cap.vFc, fr: cap.vFr, mo: cap.vMo, tr: cap.vTr, f2: cap.vF2, po: cap.vPo === void 0 ? -1 : cap.vPo };
        return out;
      },
      // el tempo del anfitrión, para los pasos
      tempo(bpm) {
        if (Number(bpm) > 0) tempoBpm = Math.max(20, Math.min(400, Number(bpm)));
      },
      // la rueda de modulación (CC 1), para la matriz
      control(cc, valor) {
        const x = Number(valor) || 0;
        if (cc === 1) rueda = Math.max(0, Math.min(1, x / 127));
        else if (cc === 101) rpn[0] = x;
        else if (cc === 100) rpn[1] = x;
        else if (cc === 6 && rpn[0] === 0 && rpn[1] === 0) rangoDoblez = Math.max(0, Math.min(48, x));
      },
      // la rueda de pitch: de −1 a 1 (el procesador la saca de los 14 bits del MIDI)
      doblar(x) {
        doblez = Math.max(-1, Math.min(1, Number(x) || 0));
      },
      // el aftertouch: sin nota, el del canal; con nota, el de las voces de esa nota
      presion(valor, nota) {
        const x = Math.max(0, Math.min(1, (Number(valor) || 0) / 127));
        if (nota === void 0 || nota === null) presionCanal = x;
        else for (const v2 of voces) if (v2.nota === nota) v2.presion = x;
      }
    };
  }
  return {
    ...FX ? { TIPOS_FX: FX.TIPOS_FX, USA_FX: FX.USA_FX, PARTIDA_FX: FX.PARTIDA_FX } : {},
    PARAMS,
    TIPOS_FILTRO,
    CUBOS: Z.NOMBRES,
    respuestaZ: Z.respuesta,
    complejoZ: Z.complejo,
    FORMAS,
    DESTINOS,
    FUENTES_M,
    DESTINOS_M,
    RUTAS,
    MACROS,
    POLARIDAD,
    crear,
    cicloDibujado,
    armonicosDeCiclo,
    armonicosDeOsc
  };
}

// wirwir/oscilador.js
function osciladorWirwir() {
  const TABLA = 2048;
  const NIVELES = [64, 32, 16, 8, 4, 2, 1];
  const CUANTOS = [16, 32, 64];
  const SENO2 = new Float32Array(TABLA);
  for (let i = 0; i < TABLA; i++) SENO2[i] = Math.sin(2 * Math.PI * i / TABLA);
  const armonicosDeOsc = (osc2) => {
    const n = CUANTOS.includes(Math.round(Number(osc2 && osc2.n))) ? Math.round(Number(osc2.n)) : 32;
    const dado = osc2 && Array.isArray(osc2.arm);
    const arm = new Float64Array(n);
    const fas = new Float64Array(n);
    for (let k = 0; k < n; k++) {
      arm[k] = dado ? Math.max(0, Math.min(1, Number(osc2.arm[k]) || 0)) : k === 0 ? 1 : 0;
      fas[k] = osc2 && Array.isArray(osc2.fas) ? Number(osc2.fas[k]) || 0 : 0;
    }
    return { n, arm, fas };
  };
  const cacheTablas = /* @__PURE__ */ new Map();
  const tablasDibujadas = (osc2) => {
    const { n, arm, fas } = armonicosDeOsc(osc2);
    const clave = `${n}|${arm.join(",")}|${fas.join(",")}`;
    const ya = cacheTablas.get(clave);
    if (ya) return ya;
    const suma = new Float64Array(TABLA);
    const fotos = [];
    for (let k = 0; k < n; k++) {
      if (arm[k] > 0) {
        const a = arm[k] * Math.cos(fas[k]);
        const b = arm[k] * Math.sin(fas[k]);
        for (let i = 0; i < TABLA; i++) {
          const j = (k + 1) * i & TABLA - 1;
          suma[i] += a * SENO2[j] + b * SENO2[j + TABLA / 4 & TABLA - 1];
        }
      }
      if (NIVELES.includes(k + 1)) fotos.push({ h: k + 1, t: Float32Array.from(suma) });
    }
    let pico = 0;
    for (let i = 0; i < TABLA; i++) pico = Math.max(pico, Math.abs(suma[i]));
    const escala2 = pico > 1e-6 ? 1 / pico : 0;
    const tablas = fotos.reverse().map(({ h, t: t2 }) => {
      const o = new Float32Array(TABLA + 1);
      for (let i = 0; i < TABLA; i++) o[i] = t2[i] * escala2;
      o[TABLA] = o[0];
      return { h, t: o };
    });
    if (cacheTablas.size >= 48) cacheTablas.delete(cacheTablas.keys().next().value);
    cacheTablas.set(clave, tablas);
    return tablas;
  };
  const MAX_FILA = 8;
  const filaDeOsc = (osc2) => {
    const f = osc2 && Array.isArray(osc2.fila) ? osc2.fila.slice(0, MAX_FILA) : [];
    if (f.length < 2) return [osc2];
    const cual = Math.max(0, Math.min(f.length - 1, Math.round(Number(osc2.cual) || 0)));
    return f.map((w, i) => i === cual ? osc2 : w && typeof w === "object" ? w : {});
  };
  const tablasDeFila = (osc2) => filaDeOsc(osc2).map(tablasDibujadas);
  const tablaPara = (tablas, f) => {
    const caben = 0.48 / Math.max(1e-6, f);
    for (const x of tablas) if (x.h <= caben) return x.t;
    return tablas[tablas.length - 1].t;
  };
  const cicloDibujado = (osc2, puntos = 256) => {
    const t2 = tablasDibujadas(osc2)[0].t;
    const o = new Float32Array(puntos);
    for (let i = 0; i < puntos; i++) o[i] = t2[Math.round(i * TABLA / puntos) & TABLA - 1];
    return o;
  };
  const armonicosDeCiclo = (ciclo, n) => {
    const P = ciclo.length;
    const arm = [];
    const fas = [];
    let max = 0;
    for (let k = 1; k <= n; k++) {
      let a = 0;
      let b = 0;
      for (let i = 0; i < P; i++) {
        const w = 2 * Math.PI * k * i / P;
        a += ciclo[i] * Math.sin(w);
        b += ciclo[i] * Math.cos(w);
      }
      const m = k < P / 2 ? Math.hypot(a, b) : 0;
      arm.push(m);
      fas.push(m > 0 ? Math.atan2(b, a) : 0);
      max = Math.max(max, m);
    }
    return {
      arm: arm.map((m) => max > 0 ? Math.round(m / max * 1e3) / 1e3 : 0).map((m) => m < 4e-3 ? 0 : m),
      fas: fas.map((x) => Math.round(x * 1e3) / 1e3)
    };
  };
  const blep = (t2, dt) => {
    if (t2 < dt) {
      const x = t2 / dt;
      return x + x - x * x - 1;
    }
    if (t2 > 1 - dt) {
      const x = (t2 - 1) / dt;
      return x * x + x + x + 1;
    }
    return 0;
  };
  const onda = (c, t2, dt) => {
    if (c.forma === 0) return Math.sin(2 * Math.PI * t2);
    if (c.forma === 1) return 1 - 4 * Math.abs(t2 - 0.5);
    if (c.forma === 2) return 2 * t2 - 1 - blep(t2, dt);
    if (c.forma === 4) {
      const x = t2 * TABLA;
      const i = x | 0;
      const a = c.tab[i] + (c.tab[i + 1] - c.tab[i]) * (x - i);
      if (!(c.mz > 0)) return a;
      const b = c.tab2[i] + (c.tab2[i + 1] - c.tab2[i]) * (x - i);
      return a + (b - a) * c.mz;
    }
    const w = c.ancho;
    let t22 = t2 + 1 - w;
    if (t22 >= 1) t22 -= 1;
    return (t2 < w ? 1 : -1) + blep(t2, dt) - blep(t22, dt);
  };
  const cruda = (c, t2) => {
    if (c.forma === 0) return Math.sin(2 * Math.PI * t2);
    if (c.forma === 1) return 1 - 4 * Math.abs(t2 - 0.5);
    if (c.forma === 2) return 2 * t2 - 1;
    if (c.forma === 4) {
      const i = Math.round(t2 * TABLA) & TABLA - 1;
      return c.mz > 0 ? c.tab[i] + (c.tab2[i] - c.tab[i]) * c.mz : c.tab[i];
    }
    return t2 < c.ancho ? 1 : -1;
  };
  const oscilar = (cap, t2, dt) => {
    const c = cap.c;
    if (cap.beE !== 1 && cap.beE) t2 = t2 < 0.5 ? 0.5 * Math.pow(2 * t2, cap.beE) : 1 - 0.5 * Math.pow(2 - 2 * t2, cap.beE);
    if (cap.foF > 1) {
      const u = t2 * cap.foF;
      if (u >= 1) return 0;
      const dd = dt * cap.foF;
      const y = cap.sy > 1 ? onda(c, u * cap.sy % 1, dd * cap.sy) : onda(c, u, dd);
      return y * (0.5 - 0.5 * Math.cos(2 * Math.PI * u)) * Math.min(2, Math.sqrt(cap.foF));
    }
    if (!(cap.sy > 1)) return onda(c, t2, dt);
    const x = t2 * cap.sy;
    return onda(c, x - Math.floor(x), dt * cap.sy) + 0.5 * cap.syJ * blep(t2, dt);
  };
  return { TABLA, CUANTOS, MAX_FILA, armonicosDeOsc, tablasDibujadas, filaDeOsc, tablasDeFila, tablaPara, cicloDibujado, armonicosDeCiclo, blep, onda, cruda, oscilar };
}

// wirwir/filtroz.js
function filtroZWirwir() {
  const SECC = 7;
  const PK = 0;
  const LP = 1;
  const HP = 2;
  const veces = (base, razones, g, q) => razones.map((r, i) => [base * r, Array.isArray(g) ? g[i] : g, q]);
  const OCT = [1, 2, 4, 8, 16, 32, 64];
  const CUBOS = [
    {
      // A → U con «Morph»; E → I con «Transformación»
      nombre: "Vocales",
      t: [HP, PK, PK, PK, PK, PK, LP],
      gan: -9,
      e: [
        [[90, 0, 0.7], [730, 12, 6], [1090, 10, 8], [2440, 8, 10], [3300, 4, 10], [4500, 2, 8], [5500, 0, 0.7]],
        [[90, 0, 0.7], [300, 12, 5], [870, 9, 8], [2240, 5, 10], [3300, 2, 10], [4500, 0.5, 8], [5500, 0, 0.7]],
        [[90, 0, 0.7], [530, 12, 6], [1840, 10, 9], [2480, 8, 10], [3300, 4, 10], [4500, 2, 8], [5500, 0, 0.7]],
        [[90, 0, 0.7], [270, 12, 5], [2290, 10, 10], [3010, 9, 10], [3600, 5, 10], [4500, 2, 8], [5500, 0, 0.7]]
      ]
    },
    {
      // un pasa bajos que con «Morph» se vuelve pasa banda (el ejemplo del manual del UltraProteus);
      // «Transformación» le agrega un pico resonante en el corte
      nombre: "Bajos a banda",
      t: [HP, HP, LP, LP, PK, PK, PK],
      gan: -1,
      e: [
        [[20, 0, 0.7], [20, 0, 0.7], [700, 0, 0.7], [700, 0, 0.7], [700, 0.5, 1], [2e3, 0.5, 1], [5e3, 0.5, 1]],
        [[700, 0, 1], [700, 0, 1], [700, 0, 1], [700, 0, 1], [700, 0.5, 1], [2e3, 0.5, 1], [5e3, 0.5, 1]],
        [[20, 0, 0.7], [20, 0, 0.7], [700, 0, 0.7], [700, 0, 0.7], [700, 12, 8], [2e3, 0.5, 1], [5e3, 0.5, 1]],
        [[700, 0, 1], [700, 0, 1], [700, 0, 1], [700, 0, 1], [700, 12, 8], [2e3, 0.5, 1], [5e3, 0.5, 1]]
      ]
    },
    {
      // muescas en octavas que con «Morph» se vuelven picos; «Transformación» las corre media octava
      nombre: "Peine",
      t: [PK, PK, PK, PK, PK, PK, PK],
      gan: -4,
      e: [veces(110, OCT, -18, 6), veces(110, OCT, 9, 6), veces(110 * Math.SQRT2, OCT, -18, 6), veces(110 * Math.SQRT2, OCT, 9, 6)]
    },
    {
      // siete muescas juntas que con «Morph» se abren en octavas (como un phaser); con
      // «Transformación» se vuelven picos
      nombre: "Fase",
      t: [PK, PK, PK, PK, PK, PK, PK],
      gan: -2,
      e: [
        veces(400, [1, 1.075, 1.15, 1.225, 1.3, 1.375, 1.45], -15, 4),
        veces(150, OCT.map((x) => Math.min(x, 60)), -15, 3),
        // (juntos, los siete picos se suman: por eso aquí son chicos)
        veces(400, [1, 1.075, 1.15, 1.225, 1.3, 1.375, 1.45], 2.5, 4),
        veces(150, OCT.map((x) => Math.min(x, 60)), 8, 3)
      ]
    },
    {
      // el cuerpo de un instrumento de madera, de chico a grande con «Morph»; de oscuro a brillante
      // con «Transformación»
      nombre: "Madera",
      t: [PK, PK, PK, PK, PK, PK, LP],
      gan: -5,
      e: [
        [[280, 8, 5], [460, 6, 6], [820, 7, 7], [1400, 5, 8], [2500, 4, 8], [3600, 3, 8], [4e3, 0, 0.7]],
        [[110, 9, 5], [220, 7, 6], [350, 7, 6], [580, 6, 7], [900, 5, 8], [1600, 4, 8], [4e3, 0, 0.7]],
        [[280, 8, 5], [460, 6, 6], [820, 7, 7], [1400, 5, 8], [2500, 4, 8], [3600, 3, 8], [12e3, 0, 0.7]],
        [[110, 9, 5], [220, 7, 6], [350, 7, 6], [580, 6, 7], [900, 5, 8], [1600, 4, 8], [12e3, 0, 0.7]]
      ]
    },
    {
      // picos que no son armónicos (como los de una campana), de agudo a grave con «Morph»; con
      // «Transformación» dejan de apagarse y suenan (Q de 4 a 30)
      nombre: "Metal",
      t: [PK, PK, PK, PK, PK, PK, PK],
      gan: -8,
      e: [
        veces(400, [1, 2.76, 5.4, 8.93, 13.34, 18.64, 24.8], [10, 9, 8, 7, 6, 5, 4], 4),
        veces(160, [1, 2.76, 5.4, 8.93, 13.34, 18.64, 24.8], [10, 9, 8, 7, 6, 5, 4], 4),
        veces(400, [1, 2.76, 5.4, 8.93, 13.34, 18.64, 24.8], [10, 9, 8, 7, 6, 5, 4], 30),
        veces(160, [1, 2.76, 5.4, 8.93, 13.34, 18.64, 24.8], [10, 9, 8, 7, 6, 5, 4], 30)
      ]
    },
    {
      // de una banda ancha a la de un teléfono con «Morph»; «Transformación» le agrega lo áspero
      nombre: "Tel\xE9fono",
      t: [HP, HP, LP, LP, PK, PK, PK],
      gan: -4,
      e: [
        [[60, 0, 0.7], [60, 0, 0.7], [12e3, 0, 0.7], [12e3, 0, 0.7], [1500, 0.5, 1], [2500, 0.5, 4], [800, 0.5, 2]],
        [[450, 0, 0.8], [450, 0, 0.8], [3200, 0, 0.8], [3200, 0, 0.8], [1500, 6, 1.2], [2500, 0.5, 4], [800, 0.5, 2]],
        [[60, 0, 0.7], [60, 0, 0.7], [12e3, 0, 0.7], [12e3, 0, 0.7], [1500, 0.5, 1], [2500, 10, 4], [800, -6, 2]],
        [[450, 0, 0.8], [450, 0, 0.8], [3200, 0, 0.8], [3200, 0, 0.8], [1500, 6, 1.2], [2500, 10, 4], [800, -6, 2]]
      ]
    }
  ];
  const NOMBRES2 = CUBOS.map((c) => c.nombre);
  const ESQ = CUBOS.map((c) => c.e.map((esq) => esq.map(([f, g, q]) => [Math.log(f), g, Math.log(q)])));
  const REF = 2e3;
  const nuevo = () => ({ c: new Float64Array(SECC * 5), s: new Float64Array(SECC * 4), pasa: new Uint8Array(SECC), g: 1, oL: 0, oR: 0, cu: -1, mo: NaN, tr: NaN, sh: NaN, qm: NaN });
  function coefs(z, cu, mo, tr, sh, qm, fm) {
    cu = Math.max(0, Math.min(CUBOS.length - 1, cu | 0));
    if (z.cu === cu && z.mo === mo && z.tr === tr && z.sh === sh && z.qm === qm) return;
    if (z.cu !== cu) z.s.fill(0);
    z.cu = cu;
    z.mo = mo;
    z.tr = tr;
    z.sh = sh;
    z.qm = qm;
    const C = CUBOS[cu];
    const [E0, E1, E2, E3] = ESQ[cu];
    const w0 = (1 - mo) * (1 - tr);
    const w1 = mo * (1 - tr);
    const w2 = (1 - mo) * tr;
    const w3 = mo * tr;
    for (let i = 0; i < SECC; i++) {
      const lf = w0 * E0[i][0] + w1 * E1[i][0] + w2 * E2[i][0] + w3 * E3[i][0];
      const g = w0 * E0[i][1] + w1 * E1[i][1] + w2 * E2[i][1] + w3 * E3[i][1];
      const lq = w0 * E0[i][2] + w1 * E1[i][2] + w2 * E2[i][2] + w3 * E3[i][2];
      const tipo = C.t[i];
      const k = i * 5;
      if (tipo === PK && Math.abs(g) < 0.05) {
        z.pasa[i] = 1;
        continue;
      }
      z.pasa[i] = 0;
      const f = Math.max(20, Math.min(0.45 * fm, Math.exp(lf) * sh));
      const q = Math.max(0.3, Math.min(40, Math.exp(lq) * (tipo === PK ? qm : 1)));
      const w = 2 * Math.PI * f / fm;
      const cs = Math.cos(w);
      const al = Math.sin(w) / (2 * q);
      let b0, b1, b2, a0, a1, a2;
      if (tipo === PK) {
        const A = Math.pow(10, g / 40);
        b0 = 1 + al * A;
        b1 = -2 * cs;
        b2 = 1 - al * A;
        a0 = 1 + al / A;
        a1 = -2 * cs;
        a2 = 1 - al / A;
      } else if (tipo === LP) {
        b0 = (1 - cs) / 2;
        b1 = 1 - cs;
        b2 = b0;
        a0 = 1 + al;
        a1 = -2 * cs;
        a2 = 1 - al;
      } else {
        b0 = (1 + cs) / 2;
        b1 = -(1 + cs);
        b2 = b0;
        a0 = 1 + al;
        a1 = -2 * cs;
        a2 = 1 - al;
      }
      z.c[k] = b0 / a0;
      z.c[k + 1] = b1 / a0;
      z.c[k + 2] = b2 / a0;
      z.c[k + 3] = a1 / a0;
      z.c[k + 4] = a2 / a0;
    }
    z.g = Math.pow(10, C.gan / 20);
  }
  function pasar2(z, xL, xR) {
    const c = z.c;
    const s = z.s;
    const D = 2 * SECC;
    for (let i = 0; i < SECC; i++) {
      if (z.pasa[i]) continue;
      const k = i * 5;
      const b0 = c[k];
      const b1 = c[k + 1];
      const b2 = c[k + 2];
      const a1 = c[k + 3];
      const a2 = c[k + 4];
      const m = i * 2;
      const yL = b0 * xL + s[m];
      s[m] = b1 * xL - a1 * yL + s[m + 1];
      s[m + 1] = b2 * xL - a2 * yL;
      xL = yL;
      const n = D + m;
      const yR = b0 * xR + s[n];
      s[n] = b1 * xR - a1 * yR + s[n + 1];
      s[n + 1] = b2 * xR - a2 * yR;
      xR = yR;
    }
    z.oL = xL * z.g;
    z.oR = xR * z.g;
  }
  function pasar(z, x, o) {
    const c = z.c;
    const s = z.s;
    for (let i = 0; i < SECC; i++) {
      if (z.pasa[i]) continue;
      const k = i * 5;
      const m = o * 2 * SECC + i * 2;
      const y = c[k] * x + s[m];
      s[m] = c[k + 1] * x - c[k + 3] * y + s[m + 1];
      s[m + 1] = c[k + 2] * x - c[k + 4] * y;
      x = y;
    }
    return x * z.g;
  }
  function respuesta(cu, mo, tr, sh, qm, fm, frecs) {
    const z = nuevo();
    coefs(z, cu, mo, tr, sh, qm, fm);
    return frecs.map((f) => {
      const w = 2 * Math.PI * f / fm;
      let mag = 1;
      for (let i = 0; i < SECC; i++) {
        if (z.pasa[i]) continue;
        const [b0, b1, b2, a1, a2] = z.c.slice(i * 5, i * 5 + 5);
        const nr = b0 + b1 * Math.cos(w) + b2 * Math.cos(2 * w);
        const ni = -(b1 * Math.sin(w) + b2 * Math.sin(2 * w));
        const dr = 1 + a1 * Math.cos(w) + a2 * Math.cos(2 * w);
        const di = -(a1 * Math.sin(w) + a2 * Math.sin(2 * w));
        mag *= Math.hypot(nr, ni) / Math.hypot(dr, di);
      }
      return 20 * Math.log10(mag * z.g + 1e-12);
    });
  }
  function complejo(cu, mo, tr, sh, qm, fm, frecs) {
    const z = nuevo();
    coefs(z, cu, mo, tr, sh, qm, fm);
    return frecs.map((f) => {
      const w = 2 * Math.PI * f / fm;
      const c1 = Math.cos(w);
      const s1 = Math.sin(w);
      const c2 = Math.cos(2 * w);
      const s2 = Math.sin(2 * w);
      let re = z.g;
      let im = 0;
      for (let i = 0; i < SECC; i++) {
        if (z.pasa[i]) continue;
        const k = i * 5;
        const nr = z.c[k] + z.c[k + 1] * c1 + z.c[k + 2] * c2;
        const ni = -(z.c[k + 1] * s1 + z.c[k + 2] * s2);
        const dr = 1 + z.c[k + 3] * c1 + z.c[k + 4] * c2;
        const di = -(z.c[k + 3] * s1 + z.c[k + 4] * s2);
        const den = dr * dr + di * di;
        const hr = (nr * dr + ni * di) / den;
        const hi = (ni * dr - nr * di) / den;
        const r2 = re * hr - im * hi;
        im = re * hi + im * hr;
        re = r2;
      }
      return [re, im];
    });
  }
  return { NOMBRES: NOMBRES2, SECC, REF, nuevo, coefs, pasar, pasar2, respuesta, complejo };
}

// wirwir/efectos.js
function efectosWirwir() {
  const TIPOS_FX = ["Apagado", "Sal\xF3n", "Cuarto", "Eco", "Eco cruzado", "Chorus", "Flanger", "Phaser", "Tr\xE9molo"];
  const CONEXIONES = ["Serie", "Paralelo"];
  const USA = [[], ["l", "r", "b", "m"], ["l", "r", "b", "m"], ["r", "f", "b", "m"], ["r", "f", "b", "m"], ["r", "p", "v", "m"], ["r", "p", "v", "f", "m"], ["p", "v", "f", "m"], ["p", "v", "m"]];
  const PARTIDA = [
    {},
    { l: 2.4, r: 20, b: 6e3, m: 25 },
    { l: 0.9, r: 5, b: 7e3, m: 25 },
    { r: 375, f: 35, b: 6e3, m: 30 },
    { r: 250, f: 45, b: 6e3, m: 30 },
    { r: 10, p: 60, v: 0.3, m: 40 },
    { r: 3, p: 80, v: 0.2, f: 50, m: 50 },
    { p: 60, v: 0.4, f: 30, m: 50 },
    { p: 70, v: 4, m: 100 }
  ];
  const fx = (n) => [
    { id: `fx${n}t`, nombre: `FX ${n}: Tipo`, corto: "Tipo", grupo: `fx${n}`, tipo: "choice", opciones: TIPOS_FX, defecto: 0, min: 0, max: TIPOS_FX.length - 1 },
    { id: `fx${n}l`, nombre: `FX ${n}: Largo`, corto: "Largo", grupo: `fx${n}`, min: 0.2, max: 10, defecto: 2.4, unidad: "s", paso: 0.01, dec: 2, log: true },
    { id: `fx${n}r`, nombre: `FX ${n}: Retardo`, corto: "Retardo", grupo: `fx${n}`, min: 0.5, max: 1e3, defecto: 10, unidad: "ms", paso: 0.1, dec: 1, log: true },
    { id: `fx${n}p`, nombre: `FX ${n}: Profundidad`, corto: "Profundidad", grupo: `fx${n}`, min: 0, max: 100, defecto: 60, unidad: "%", paso: 1 },
    { id: `fx${n}v`, nombre: `FX ${n}: Velocidad`, corto: "Velocidad", grupo: `fx${n}`, min: 0.03, max: 15, defecto: 0.3, unidad: "Hz", paso: 0.01, dec: 2, log: true },
    { id: `fx${n}f`, nombre: `FX ${n}: Realimentaci\xF3n`, corto: "Realimentaci\xF3n", grupo: `fx${n}`, min: -95, max: 95, defecto: 35, unidad: "%", paso: 1 },
    { id: `fx${n}b`, nombre: `FX ${n}: Brillo`, corto: "Brillo", grupo: `fx${n}`, min: 500, max: 2e4, defecto: 6e3, unidad: "Hz", paso: 1, log: true },
    { id: `fx${n}m`, nombre: `FX ${n}: Mezcla`, corto: "Mezcla", grupo: `fx${n}`, min: 0, max: 100, defecto: 30, unidad: "%", paso: 1 }
  ];
  const PARAMS = [{ id: "fxr", nombre: "Conexi\xF3n de los efectos", corto: "Conexi\xF3n", grupo: "fx", tipo: "choice", opciones: CONEXIONES, defecto: 0, min: 0, max: 1 }, ...fx(1), ...fx(2)];
  const entre2 = (x, a, b) => Math.min(b, Math.max(a, x));
  const nada = (x) => x > -1e-15 && x < 1e-15 ? 0 : x;
  const triangulo = (u) => 1 - 4 * Math.abs(u - Math.floor(u) - 0.5);
  const crearFx = (fm) => {
    let LARGO = 1;
    while (LARGO < 1.1 * fm) LARGO *= 2;
    const MASC = LARGO - 1;
    let lI = null;
    let lD = null;
    let w = 0;
    let vuelta = 0;
    let atraso = -1;
    let fI = 0;
    let fD = 0;
    let tipo = 0;
    const ETAPAS = 8;
    const px = new Float64Array(ETAPAS * 2);
    const py = new Float64Array(ETAPAS * 2);
    let uI = 0;
    let uD = 0;
    let aI = 0;
    let aD = 0;
    let falta = 0;
    const MS = [31.7, 37.1, 41.3, 47.9, 53.3, 59.9, 67.1, 73.7];
    const DIF = [4.7, 3.6, 12.7, 9.3];
    let red = null;
    const armarRed = (cuarto) => {
      const k = cuarto ? 0.45 : 1;
      red = {
        cuarto,
        l: MS.map((x) => new Float32Array(Math.max(8, Math.round(x * k * fm / 1e3)))),
        i: new Int32Array(8),
        z: new Float64Array(8),
        y: new Float64Array(8),
        g: new Float64Array(8),
        dl: [0, 1].flatMap((o) => DIF.map((x) => new Float32Array(Math.max(4, Math.round(x * (o ? 1.07 : 1) * (cuarto ? 0.7 : 1) * fm / 1e3))))),
        di: new Int32Array(8),
        largo: -1
      };
    };
    const limpiar = () => {
      if (lI) {
        lI.fill(0);
        lD.fill(0);
      }
      px.fill(0);
      py.fill(0);
      uI = uD = fI = fD = 0;
      atraso = -1;
      falta = 0;
      red = null;
    };
    const leer = (l, d) => {
      const pos = w - d;
      const k = Math.floor(pos);
      const f = pos - k;
      return l[k & MASC] * (1 - f) + l[k + 1 & MASC] * f;
    };
    const difundir = (x, o) => {
      for (let k = o; k < o + 4; k++) {
        const l = red.dl[k];
        const j = red.di[k];
        const a = l[j];
        const g = k - o < 2 ? 0.75 : 0.625;
        const e = nada(x - g * a);
        l[j] = e;
        red.di[k] = j + 1 === l.length ? 0 : j + 1;
        x = a + g * e;
      }
      return x;
    };
    return {
      limpiar,
      mojar(eI, eD, sI, sD, desde, hasta, q) {
        if (q.t !== tipo) {
          tipo = q.t;
          limpiar();
        }
        if (!lI) {
          lI = new Float32Array(LARGO);
          lD = new Float32Array(LARGO);
        }
        const kb = q.b >= 18e3 ? 1 : 1 - Math.exp(-2 * Math.PI * entre2(q.b, 100, 2e4) / fm);
        const fb = entre2(q.f / 100, -0.95, 0.95);
        const prof = entre2(q.p / 100, 0, 1);
        const baja = tipo === 6 || tipo === 7 ? Math.pow(1 - fb * fb, 0.75) : 1;
        const paso = entre2(q.v, 0.01, 40) / fm;
        const tope = tipo === 5 ? 50 : tipo === 6 ? 20 : 1e3;
        const meta = Math.max(1, entre2(q.r, 0.1, tope) * fm / 1e3);
        if (atraso < 0) atraso = meta;
        const va = 1 - Math.exp(-1 / (0.05 * fm));
        if (tipo === 1 || tipo === 2) {
          if (!red || red.cuarto !== (tipo === 2)) armarRed(tipo === 2);
          const R = red;
          if (R.largo !== q.l) {
            R.largo = q.l;
            for (let k = 0; k < 8; k++) R.g[k] = Math.pow(10, -3 * R.l[k].length / (entre2(q.l, 0.1, 20) * fm));
          }
          for (let i = desde; i < hasta; i++) {
            atraso += (meta - atraso) * va;
            lI[w] = eI[i];
            lD[w] = eD[i];
            const xI = difundir(leer(lI, atraso), 0);
            const xD = difundir(leer(lD, atraso), 4);
            w = w + 1 & MASC;
            let s = 0;
            for (let k = 0; k < 8; k++) {
              const a = R.l[k][R.i[k]];
              R.z[k] = nada(R.z[k] + (a - R.z[k]) * kb);
              R.y[k] = R.z[k] * R.g[k];
              s += R.y[k];
            }
            s *= 0.25;
            for (let k = 0; k < 8; k++) {
              const l = R.l[k];
              l[R.i[k]] = nada((k & 1 ? xD : xI) * 0.5 + R.y[k] - s);
              R.i[k] = R.i[k] + 1 === l.length ? 0 : R.i[k] + 1;
            }
            const y = R.y;
            sI[i] = 0.7 * (y[0] - y[2] + y[4] - y[6] + 0.5 * (y[1] - y[5]));
            sD[i] = 0.7 * (y[1] - y[3] + y[5] - y[7] + 0.5 * (y[2] - y[6]));
          }
          return;
        }
        if (tipo === 3 || tipo === 4) {
          const cruz = tipo === 4;
          for (let i = desde; i < hasta; i++) {
            atraso += (meta - atraso) * va;
            const a = leer(lI, atraso);
            const b = leer(lD, atraso);
            fI = nada(fI + (a - fI) * kb);
            fD = nada(fD + (b - fD) * kb);
            if (cruz) {
              lI[w] = 0.5 * (eI[i] + eD[i]) + fb * fD;
              lD[w] = fI;
            } else {
              lI[w] = eI[i] + fb * fI;
              lD[w] = eD[i] + fb * fD;
            }
            w = w + 1 & MASC;
            sI[i] = fI;
            sD[i] = fD;
          }
          return;
        }
        if (tipo === 5 || tipo === 6) {
          const re = tipo === 6 ? fb : 0;
          const lado = tipo === 5 ? 0.5 : 0.25;
          for (let i = desde; i < hasta; i++) {
            atraso += (meta - atraso) * va;
            const am = atraso * 0.9 * prof;
            const a = leer(lI, Math.max(1, atraso + am * triangulo(vuelta)));
            const b = leer(lD, Math.max(1, atraso + am * triangulo(vuelta + lado)));
            vuelta += paso;
            if (vuelta >= 1) vuelta -= 1;
            lI[w] = nada(baja * eI[i] + re * a);
            lD[w] = nada(baja * eD[i] + re * b);
            w = w + 1 & MASC;
            sI[i] = a;
            sD[i] = b;
          }
          return;
        }
        if (tipo === 7) {
          const coef = (u) => {
            const x = Math.tan(Math.PI * entre2(800 * Math.pow(2, 2.5 * prof * Math.sin(2 * Math.PI * u)), 20, 0.45 * fm) / fm);
            return (x - 1) / (x + 1);
          };
          for (let i = desde; i < hasta; i++) {
            if (falta <= 0) {
              aI = coef(vuelta);
              aD = coef(vuelta + 0.25);
              falta = 8;
            }
            falta -= 1;
            vuelta += paso;
            if (vuelta >= 1) vuelta -= 1;
            let l = baja * eI[i] + fb * uI;
            let r = baja * eD[i] + fb * uD;
            for (let j = 0; j < ETAPAS * 2; j += 2) {
              const a = aI * l + px[j] - aI * py[j];
              px[j] = l;
              py[j] = l = nada(a);
              const b = aD * r + px[j + 1] - aD * py[j + 1];
              px[j + 1] = r;
              py[j + 1] = r = nada(b);
            }
            uI = l;
            uD = r;
            sI[i] = l;
            sD[i] = r;
          }
          return;
        }
        for (let i = desde; i < hasta; i++) {
          const s = 0.5 * Math.sin(2 * Math.PI * vuelta);
          vuelta += paso;
          if (vuelta >= 1) vuelta -= 1;
          sI[i] = eI[i] * (1 - prof * (0.5 - s));
          sD[i] = eD[i] * (1 - prof * (0.5 + s));
        }
      }
    };
  };
  const crear = (fm) => {
    const F = [crearFx(fm), crearFx(fm)];
    const Q = [1, 2].map((n) => ({ ids: ["t", "l", "r", "p", "v", "f", "b", "m"].map((c) => [c, `fx${n}${c}`]), t: 0, m: -1 }));
    const DEF = {};
    for (const p of PARAMS) DEF[p.id] = p.defecto;
    let mI = [new Float32Array(128), new Float32Array(128)];
    let mD = [new Float32Array(128), new Float32Array(128)];
    const vm = 1 - Math.exp(-1 / (0.01 * fm));
    let callado = 0;
    let borrar = 0;
    const procesar = (sL, sR, desde, hasta, p) => {
      let hay = false;
      for (const q of Q) {
        const antes = q.t;
        const m = q.m;
        for (const [c, id] of q.ids) q[c] = p && Number.isFinite(p[id]) ? p[id] : DEF[id];
        q.t = entre2(Math.round(q.t), 0, TIPOS_FX.length - 1);
        q.meta = entre2(q.m / 100, 0, 1);
        q.m = antes === q.t && m >= 0 ? m : q.meta;
        if (q.t > 0) hay = true;
      }
      if (!hay) return;
      if (borrar > 0) {
        borrar -= hasta - desde;
        if (borrar <= 0) for (const f of F) f.limpiar();
        else for (const q of Q) q.meta = 0;
      }
      let pico = 0;
      for (let i = desde; i < hasta; i++) pico = Math.max(pico, Math.abs(sL[i]), Math.abs(sR[i]));
      if (pico > 1e-7) callado = 0;
      else if (callado > 2 * fm) return;
      if (mI[0].length < hasta) {
        mI = mI.map(() => new Float32Array(hasta));
        mD = mD.map(() => new Float32Array(hasta));
      }
      const paralelo = Math.round(p && Number.isFinite(p.fxr) ? p.fxr : 0) === 1 && Q[0].t > 0 && Q[1].t > 0;
      if (paralelo) {
        for (const k of [0, 1]) F[k].mojar(sL, sR, mI[k], mD[k], desde, hasta, Q[k]);
        for (let i = desde; i < hasta; i++) {
          const a = Q[0].m += (Q[0].meta - Q[0].m) * vm;
          const b = Q[1].m += (Q[1].meta - Q[1].m) * vm;
          const seco = Math.max(0, 1 - a - b);
          sL[i] = sL[i] * seco + mI[0][i] * a + mI[1][i] * b;
          sR[i] = sR[i] * seco + mD[0][i] * a + mD[1][i] * b;
        }
      } else {
        for (const k of [0, 1]) {
          const q = Q[k];
          if (q.t === 0) continue;
          F[k].mojar(sL, sR, mI[k], mD[k], desde, hasta, q);
          for (let i = desde; i < hasta; i++) {
            const a = q.m += (q.meta - q.m) * vm;
            sL[i] = sL[i] * (1 - a) + mI[k][i] * a;
            sR[i] = sR[i] * (1 - a) + mD[k][i] * a;
          }
        }
      }
      let sale = 0;
      for (let i = desde; i < hasta; i++) sale = Math.max(sale, Math.abs(sL[i]), Math.abs(sR[i]));
      callado = pico <= 1e-7 && sale <= 1e-6 ? callado + (hasta - desde) : 0;
    };
    const callar = () => {
      borrar = Math.round(0.06 * fm);
    };
    return { procesar, callar };
  };
  return { TIPOS_FX, CONEXIONES, USA_FX: USA, PARTIDA_FX: PARTIDA, PARAMS, crear };
}

// wirwir/procesador.js
function procesadorWirwir(moduleId, nucleo, oscilador, filtroZ, efectos) {
  const ambito = globalThis.webAudioModules.getModuleScope(moduleId);
  const { WamProcessor, WamParameterInfo } = ambito;
  const N2 = nucleo(oscilador, filtroZ, efectos);
  const ids = N2.PARAMS.map((p) => p.id);
  class ProcesadorWirwir extends WamProcessor {
    constructor(options) {
      super(options);
      this._s = N2.crear(sampleRate);
      this._p = {};
      for (const p of N2.PARAMS) this._p[p.id] = p.defecto;
      this._tmpR = new Float32Array(128);
    }
    _generateWamParameterInfo() {
      const info = {};
      for (const p of N2.PARAMS) {
        info[p.id] = new WamParameterInfo(p.id, {
          type: p.tipo || "float",
          label: p.nombre,
          defaultValue: p.defecto,
          minValue: p.min,
          maxValue: p.max,
          units: p.unidad || "",
          choices: p.opciones
        });
      }
      return info;
    }
    async _onMessage(message) {
      const d = message.data;
      if (d && d.pz) {
        if (d.pz === "muestra") this._s.ponerMuestra(d.m, d.canales, d.fm);
        else if (d.pz === "quitar") this._s.quitarMuestra(d.m);
        else if (d.pz === "inst") this._s.ponerInstrumento(d.inst);
        else if (d.pz === "callar") this._s.callar();
        else if (d.pz === "vivo") {
          this._vivoSi = !!d.si;
          this._s.pedirVivo(this._vivoSi);
        }
        return;
      }
      return super._onMessage(message);
    }
    // El tempo del anfitrión (`wam-transport`): se le pasa al nodo, que es el que estira.
    _onTransport(datos) {
      const bpm = datos && Number(datos.tempo);
      if (bpm > 0 && bpm !== this._bpm) {
        this._bpm = bpm;
        this._s.tempo(bpm);
        this.port.postMessage({ pz: "tempo", bpm });
      }
    }
    _onMidi(midi) {
      const b = midi && midi.bytes;
      if (!b) return;
      const tipo = b[0] & 240;
      if (tipo === 144 && b[2] > 0) this._s.notaOn(b[1], b[2], this._p);
      else if (tipo === 128 || tipo === 144 && b[2] === 0) this._s.notaOff(b[1]);
      else if (tipo === 176 && (b[1] === 120 || b[1] === 123)) this._s.callar();
      else if (tipo === 176) this._s.control(b[1], b[2]);
      else if (tipo === 208) this._s.presion(b[1]);
      else if (tipo === 224) this._s.doblar(((b[2] << 7 | b[1]) - 8192) / 8192);
      else if (tipo === 160) this._s.presion(b[2], b[1]);
    }
    _process(desde, hasta, inputs, outputs) {
      const sal = outputs[0];
      if (!sal || !sal.length) return;
      const I = this._parameterInterpolators;
      let cambio = false;
      for (let k = 0; k < ids.length; k++) {
        const x = I[ids[k]].values[desde];
        if (this._p[ids[k]] !== x) {
          this._p[ids[k]] = x;
          cambio = true;
        }
      }
      if (cambio || this._p._v === void 0) this._p._v = (this._p._v || 0) + 1;
      const L = sal[0];
      const R = sal[1] || this._tmpR;
      if (!sal[1]) this._tmpR.fill(0);
      this._s.procesar(L, R, desde, hasta, this._p);
      if (!sal[1]) for (let i = desde; i < hasta; i++) L[i] = 0.5 * (L[i] + R[i]);
      if (this._vivoSi) {
        this._cuentaVivo = (this._cuentaVivo || 0) + (hasta - desde);
        if (this._cuentaVivo >= 2048) {
          this._cuentaVivo = 0;
          const v2 = this._s.vivo();
          if (v2 || this._vivoAntes) this.port.postMessage({ pz: "vivo", v: v2 });
          this._vivoAntes = !!v2;
        }
      }
    }
  }
  try {
    registerProcessor(moduleId, ProcesadorWirwir);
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
function casilla(o) {
  const { aT, deT } = escala(o);
  let valor = o.porDefecto;
  let agarrada = false;
  const caja = el(
    "span",
    `display:inline-block;min-width:54px;text-align:center;padding:1px 6px;box-sizing:border-box;background:${v("pantalla")};border:1px solid ${v("borde")};font-variant-numeric:tabular-nums;user-select:none;`
  );
  caja.setAttribute("role", "slider");
  caja.setAttribute("aria-label", o.nombre);
  const pintar = () => {
    caja.textContent = o.formato(valor);
  };
  arrastrable(caja, {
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
  "Piano FM": ["FM piano", "Piano FM", "Piano FM", "FM pianoa", "FM-\u043F\u0438\u0430\u043D\u043E", "FM\u30D4\u30A2\u30CE", "FM \uD53C\uC544\uB178", "FM\u94A2\u7434", "\u0E40\u0E1B\u0E35\u0E22\u0E42\u0E19 FM"],
  "Piano 12bit": ["12-bit piano", "Piano 12 bits", "Piano 12 bits", "12 biteko pianoa", "12-\u0431\u0438\u0442\u043D\u043E\u0435 \u0444\u043E\u0440\u0442\u0435\u043F\u0438\u0430\u043D\u043E", "12\u30D3\u30C3\u30C8\u30FB\u30D4\u30A2\u30CE", "12\uBE44\uD2B8 \uD53C\uC544\uB178", "12\u4F4D\u94A2\u7434", "\u0E40\u0E1B\u0E35\u0E22\u0E42\u0E19 12 \u0E1A\u0E34\u0E15"],
  "Marimba": ["Marimba", "Marimba", "Marimba", "Marinba", "\u041C\u0430\u0440\u0438\u043C\u0431\u0430", "\u30DE\u30EA\u30F3\u30D0", "\uB9C8\uB9BC\uBC14", "\u9A6C\u6797\u5DF4", "\u0E21\u0E32\u0E23\u0E34\u0E21\u0E1A\u0E32"],
  "Vibr\xE1fono": ["Vibraphone", "Vibrafone", "Vibraphone", "Bibrafonoa", "\u0412\u0438\u0431\u0440\u0430\u0444\u043E\u043D", "\u30D3\u30D6\u30E9\u30D5\u30A9\u30F3", "\uBE44\uBE0C\uB77C\uD3F0", "\u98A4\u97F3\u7434", "\u0E44\u0E27\u0E1A\u0E23\u0E32\u0E42\u0E1F\u0E19"],
  "Xil\xF3fono": ["Xylophone", "Xilofone", "Xylophone", "Xilofonoa", "\u041A\u0441\u0438\u043B\u043E\u0444\u043E\u043D", "\u30B7\u30ED\u30D5\u30A9\u30F3", "\uC2E4\uB85C\uD3F0", "\u6728\u7434", "\u0E44\u0E0B\u0E42\u0E25\u0E42\u0E1F\u0E19"],
  "Clavec\xEDn": ["Harpsichord", "Cravo", "Clavecin", "Klabezina", "\u041A\u043B\u0430\u0432\u0435\u0441\u0438\u043D", "\u30C1\u30A7\u30F3\u30D0\u30ED", "\uD558\uD504\uC2DC\uCF54\uB4DC", "\u7FBD\u7BA1\u952E\u7434", "\u0E2E\u0E32\u0E23\u0E4C\u0E1B\u0E0B\u0E34\u0E04\u0E2D\u0E23\u0E4C\u0E14"],
  "Arpa": ["Harp", "Harpa", "Harpe", "Arpa", "\u0410\u0440\u0444\u0430", "\u30CF\u30FC\u30D7", "\uD558\uD504", "\u7AD6\u7434", "\u0E2E\u0E32\u0E23\u0E4C\u0E1B"],
  "\xD3rgano de tubos": ["Pipe organ", "\xD3rg\xE3o de tubos", "Orgue \xE0 tuyaux", "Hodi-organoa", "\u0414\u0443\u0445\u043E\u0432\u043E\u0439 \u043E\u0440\u0433\u0430\u043D", "\u30D1\u30A4\u30D7\u30AA\u30EB\u30AC\u30F3", "\uD30C\uC774\uD504 \uC624\uB974\uAC04", "\u7BA1\u98CE\u7434", "\u0E44\u0E1B\u0E1B\u0E4C\u0E2D\u0E2D\u0E23\u0E4C\u0E41\u0E01\u0E19"],
  "Flauta traversa": ["Flute", "Flauta transversal", "Fl\xFBte traversi\xE8re", "Zeharkako txirula", "\u041F\u043E\u043F\u0435\u0440\u0435\u0447\u043D\u0430\u044F \u0444\u043B\u0435\u0439\u0442\u0430", "\u30D5\u30EB\u30FC\u30C8", "\uD50C\uB8E8\uD2B8", "\u957F\u7B1B", "\u0E1F\u0E25\u0E39\u0E15"],
  "Mbira": ["Mbira", "Mbira", "Mbira", "Mbira", "\u041C\u0431\u0438\u0440\u0430", "\u30E0\u30D3\u30E9", "\uC74C\uBE44\uB77C", "\u59C6\u6BD4\u62C9", "\u0E2D\u0E36\u0E21\u0E1A\u0E35\u0E23\u0E32"],
  "Glockenspiel": ["Glockenspiel", "Glockenspiel", "Glockenspiel", "Glockenspiela", "\u0413\u043B\u043E\u043A\u0435\u043D\u0448\u043F\u0438\u043B\u044C", "\u30B0\u30ED\u30C3\u30B1\u30F3\u30B7\u30E5\u30D4\u30FC\u30EB", "\uAE00\uB85C\uCF04\uC288\uD544", "\u949F\u7434", "\u0E01\u0E25\u0E47\u0E2D\u0E01\u0E40\u0E04\u0E19\u0E0A\u0E1B\u0E35\u0E25"],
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
  SYNTH90_Digital1: ["SYNTH90_Digital1", "SYNTH90_Digital1", "SYNTH90_Digital1", "SYNTH90_Digital1", "SYNTH90_Digital1", "SYNTH90_Digital1", "SYNTH90_Digital1", "SYNTH90_Digital1", "SYNTH90_Digital1"],
  SYNTH90_TenorSax: ["SYNTH90_TenorSax", "SYNTH90_TenorSax", "SYNTH90_TenorSax", "SYNTH90_TenorSax", "SYNTH90_TenorSax", "SYNTH90_TenorSax", "SYNTH90_TenorSax", "SYNTH90_TenorSax", "SYNTH90_TenorSax"],
  SYNTH90_SawWave: ["SYNTH90_SawWave", "SYNTH90_SawWave", "SYNTH90_SawWave", "SYNTH90_SawWave", "SYNTH90_SawWave", "SYNTH90_SawWave", "SYNTH90_SawWave", "SYNTH90_SawWave", "SYNTH90_SawWave"],
  Habladora: ["Talker", "Faladora", "Bavarde", "Hizlaria", "\u0411\u043E\u043B\u0442\u0443\u0448\u043A\u0430", "\u304A\u3057\u3083\u3079\u308A", "\uC218\uB2E4\uC7C1\uC774", "\u8BDD\u5323\u5B50", "\u0E0A\u0E48\u0E32\u0E07\u0E1E\u0E39\u0E14"],
  "Saxo digital": ["Digital sax", "Sax digital", "Saxo num\xE9rique", "Saxo digitala", "\u0426\u0438\u0444\u0440\u043E\u0432\u043E\u0439 \u0441\u0430\u043A\u0441\u043E\u0444\u043E\u043D", "\u30C7\u30B8\u30BF\u30EB\u30B5\u30C3\u30AF\u30B9", "\uB514\uC9C0\uD138 \uC0C9\uC18C\uD3F0", "\u6570\u5B57\u8428\u514B\u65AF", "\u0E41\u0E0B\u0E01\u0E42\u0E0B\u0E42\u0E1F\u0E19\u0E14\u0E34\u0E08\u0E34\u0E17\u0E31\u0E25"],
  "Mono ancho": ["Wide mono", "Mono largo", "Mono large", "Mono zabala", "\u0428\u0438\u0440\u043E\u043A\u043E\u0435 \u043C\u043E\u043D\u043E", "\u30EF\u30A4\u30C9\u30E2\u30CE", "\uC640\uC774\uB4DC \uBAA8\uB178", "\u5BBD\u9614\u5355\u97F3", "\u0E42\u0E21\u0E42\u0E19\u0E01\u0E27\u0E49\u0E32\u0E07"],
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
  "Entrada del vaiv\xE9n 1": ["LFO 1 fade-in", "Entrada do LFO 1", "Entr\xE9e du LFO 1", "LFO 1aren sarrera", "\u0412\u0445\u043E\u0434 LFO 1", "LFO 1\u306E\u30D5\u30A7\u30FC\u30C9\u30A4\u30F3", "LFO 1 \uD398\uC774\uB4DC \uC778", "LFO 1 \u6E10\u5165", "\u0E01\u0E32\u0E23\u0E40\u0E1F\u0E14\u0E40\u0E02\u0E49\u0E32\u0E02\u0E2D\u0E07 LFO 1"],
  "Entrada del vaiv\xE9n 2": ["LFO 2 fade-in", "Entrada do LFO 2", "Entr\xE9e du LFO 2", "LFO 2aren sarrera", "\u0412\u0445\u043E\u0434 LFO 2", "LFO 2\u306E\u30D5\u30A7\u30FC\u30C9\u30A4\u30F3", "LFO 2 \uD398\uC774\uB4DC \uC778", "LFO 2 \u6E10\u5165", "\u0E01\u0E32\u0E23\u0E40\u0E1F\u0E14\u0E40\u0E02\u0E49\u0E32\u0E02\u0E2D\u0E07 LFO 2"],
  "Al soltar del vaiv\xE9n 1": ["LFO 1 release fade", "LFO 1 ao soltar", "LFO 1 au rel\xE2chement", "LFO 1 askatzean", "LFO 1 \u043F\u0440\u0438 \u043E\u0442\u043F\u0443\u0441\u043A\u0430\u043D\u0438\u0438", "LFO 1\u306E\u30EA\u30EA\u30FC\u30B9", "LFO 1 \uB9B4\uB9AC\uC2A4", "LFO 1 \u677E\u5F00\u65F6", "LFO 1 \u0E40\u0E21\u0E37\u0E48\u0E2D\u0E1B\u0E25\u0E48\u0E2D\u0E22"],
  "Al soltar del vaiv\xE9n 2": ["LFO 2 release fade", "LFO 2 ao soltar", "LFO 2 au rel\xE2chement", "LFO 2 askatzean", "LFO 2 \u043F\u0440\u0438 \u043E\u0442\u043F\u0443\u0441\u043A\u0430\u043D\u0438\u0438", "LFO 2\u306E\u30EA\u30EA\u30FC\u30B9", "LFO 2 \uB9B4\uB9AC\uC2A4", "LFO 2 \u677E\u5F00\u65F6", "LFO 2 \u0E40\u0E21\u0E37\u0E48\u0E2D\u0E1B\u0E25\u0E48\u0E2D\u0E22"],
  "Se apaga en (vaiv\xE9n 1)": ["LFO 1 fade-out", "LFO 1 se apaga em", "Extinction du LFO 1", "LFO 1 itzaltzen da", "\u0417\u0430\u0442\u0443\u0445\u0430\u043D\u0438\u0435 LFO 1", "LFO 1\u306E\u30D5\u30A7\u30FC\u30C9\u30A2\u30A6\u30C8", "LFO 1 \uD398\uC774\uB4DC \uC544\uC6C3", "LFO 1 \u6E10\u5F31", "\u0E01\u0E32\u0E23\u0E40\u0E1F\u0E14\u0E2D\u0E2D\u0E01\u0E02\u0E2D\u0E07 LFO 1"],
  "Se apaga en (vaiv\xE9n 2)": ["LFO 2 fade-out", "LFO 2 se apaga em", "Extinction du LFO 2", "LFO 2 itzaltzen da", "\u0417\u0430\u0442\u0443\u0445\u0430\u043D\u0438\u0435 LFO 2", "LFO 2\u306E\u30D5\u30A7\u30FC\u30C9\u30A2\u30A6\u30C8", "LFO 2 \uD398\uC774\uB4DC \uC544\uC6C3", "LFO 2 \u6E10\u5F31", "\u0E01\u0E32\u0E23\u0E40\u0E1F\u0E14\u0E2D\u0E2D\u0E01\u0E02\u0E2D\u0E07 LFO 2"],
  "Dura (vaiv\xE9n 1)": ["LFO 1 hold", "Dura\xE7\xE3o do LFO 1", "Maintien du LFO 1", "LFO 1aren iraupena", "\u0423\u0434\u0435\u0440\u0436\u0430\u043D\u0438\u0435 LFO 1", "LFO 1\u306E\u30DB\u30FC\u30EB\u30C9", "LFO 1 \uD640\uB4DC", "LFO 1 \u4FDD\u6301", "\u0E01\u0E32\u0E23\u0E04\u0E49\u0E32\u0E07\u0E02\u0E2D\u0E07 LFO 1"],
  "Dura (vaiv\xE9n 2)": ["LFO 2 hold", "Dura\xE7\xE3o do LFO 2", "Maintien du LFO 2", "LFO 2aren iraupena", "\u0423\u0434\u0435\u0440\u0436\u0430\u043D\u0438\u0435 LFO 2", "LFO 2\u306E\u30DB\u30FC\u30EB\u30C9", "LFO 2 \uD640\uB4DC", "LFO 2 \u4FDD\u6301", "\u0E01\u0E32\u0E23\u0E04\u0E49\u0E32\u0E07\u0E02\u0E2D\u0E07 LFO 2"],
  Dura: ["Hold", "Dura", "Maintien", "Iraupena", "\u0423\u0434\u0435\u0440\u0436\u0430\u043D\u0438\u0435", "\u30DB\u30FC\u30EB\u30C9", "\uD640\uB4DC", "\u4FDD\u6301", "\u0E04\u0E49\u0E32\u0E07"],
  "Al soltar": ["On release", "Ao soltar", "Au rel\xE2chement", "Askatzean", "\u041F\u0440\u0438 \u043E\u0442\u043F\u0443\u0441\u043A\u0430\u043D\u0438\u0438", "\u30EA\u30EA\u30FC\u30B9\u6642", "\uB193\uC744 \uB54C", "\u677E\u5F00\u65F6", "\u0E40\u0E21\u0E37\u0E48\u0E2D\u0E1B\u0E25\u0E48\u0E2D\u0E22"],
  "Se apaga en": ["Fades out in", "Apaga em", "S'\xE9teint en", "Itzaltzen da", "\u0417\u0430\u0442\u0443\u0445\u0430\u0435\u0442 \u0437\u0430", "\u30D5\u30A7\u30FC\u30C9\u30A2\u30A6\u30C8", "\uC0AC\uB77C\uC9C0\uB294 \uC2DC\uAC04", "\u6E10\u5F31\u65F6\u95F4", "\u0E08\u0E32\u0E07\u0E2B\u0E32\u0E22\u0E43\u0E19"],
  "Ligado entre muestras": ["Legato across samples", "Ligado entre amostras", "Legato entre \xE9chantillons", "Lotura laginen artean", "\u041B\u0435\u0433\u0430\u0442\u043E \u043C\u0435\u0436\u0434\u0443 \u0441\u044D\u043C\u043F\u043B\u0430\u043C\u0438", "\u30B5\u30F3\u30D7\u30EB\u9593\u306E\u30EC\u30AC\u30FC\u30C8", "\uC0D8\uD50C \uAC04 \uB808\uAC00\uD1A0", "\u91C7\u6837\u95F4\u8FDE\u594F", "\u0E40\u0E25\u0E01\u0E32\u0E42\u0E15\u0E02\u0E49\u0E32\u0E21\u0E41\u0E0B\u0E21\u0E40\u0E1B\u0E34\u0E25"],
  "Entre muestras": ["Across samples", "Entre amostras", "Entre \xE9chantillons", "Laginen artean", "\u041C\u0435\u0436\u0434\u0443 \u0441\u044D\u043C\u043F\u043B\u0430\u043C\u0438", "\u30B5\u30F3\u30D7\u30EB\u9593", "\uC0D8\uD50C \uAC04", "\u91C7\u6837\u4E4B\u95F4", "\u0E02\u0E49\u0E32\u0E21\u0E41\u0E0B\u0E21\u0E40\u0E1B\u0E34\u0E25"],
  "Vuelve a atacar": ["Retrigger", "Ataca de novo", "R\xE9attaque", "Berriro eraso", "\u041D\u043E\u0432\u0430\u044F \u0430\u0442\u0430\u043A\u0430", "\u30EA\u30C8\u30EA\u30AC\u30FC", "\uC7AC\uD2B8\uB9AC\uAC70", "\u91CD\u65B0\u8D77\u97F3", "\u0E40\u0E23\u0E34\u0E48\u0E21\u0E43\u0E2B\u0E21\u0E48"],
  Funde: ["Crossfade", "Funde", "Fondu encha\xEEn\xE9", "Nahastu", "\u041A\u0440\u043E\u0441\u0441\u0444\u0435\u0439\u0434", "\u30AF\u30ED\u30B9\u30D5\u30A7\u30FC\u30C9", "\uD06C\uB85C\uC2A4\uD398\uC774\uB4DC", "\u4EA4\u53C9\u6E10\u53D8", "\u0E04\u0E23\u0E2D\u0E2A\u0E40\u0E1F\u0E14"],
  "Sigue la muestra": ["Keep the sample", "Segue a amostra", "Garde l'\xE9chantillon", "Lagina mantendu", "\u0422\u043E\u0442 \u0436\u0435 \u0441\u044D\u043C\u043F\u043B", "\u540C\u3058\u30B5\u30F3\u30D7\u30EB", "\uAC19\uC740 \uC0D8\uD50C \uC720\uC9C0", "\u4FDD\u6301\u91C7\u6837", "\u0E43\u0E0A\u0E49\u0E41\u0E0B\u0E21\u0E40\u0E1B\u0E34\u0E25\u0E40\u0E14\u0E34\u0E21"],
  "Fundido del ligado": ["Legato crossfade", "Fus\xE3o do ligado", "Fondu du legato", "Loturaren nahasketa", "\u041A\u0440\u043E\u0441\u0441\u0444\u0435\u0439\u0434 \u043B\u0435\u0433\u0430\u0442\u043E", "\u30EC\u30AC\u30FC\u30C8\u306E\u30AF\u30ED\u30B9\u30D5\u30A7\u30FC\u30C9", "\uB808\uAC00\uD1A0 \uD06C\uB85C\uC2A4\uD398\uC774\uB4DC", "\u8FDE\u594F\u6E10\u53D8", "\u0E04\u0E23\u0E2D\u0E2A\u0E40\u0E1F\u0E14\u0E40\u0E25\u0E01\u0E32\u0E42\u0E15"],
  Fundido: ["Fade", "Fus\xE3o", "Fondu", "Nahasketa", "\u041F\u0435\u0440\u0435\u0445\u043E\u0434", "\u30D5\u30A7\u30FC\u30C9", "\uD398\uC774\uB4DC", "\u6E10\u53D8", "\u0E40\u0E1F\u0E14"],
  "Tromb\xF3n": ["Trombone", "Trombone", "Trombone", "Tronboia", "\u0422\u0440\u043E\u043C\u0431\u043E\u043D", "\u30C8\u30ED\u30F3\u30DC\u30FC\u30F3", "\uD2B8\uB86C\uBCF8", "\u957F\u53F7", "\u0E17\u0E23\u0E2D\u0E21\u0E42\u0E1A\u0E19"],
  "Saxo tenor": ["Tenor sax", "Sax tenor", "Saxo t\xE9nor", "Saxo tenorra", "\u0422\u0435\u043D\u043E\u0440-\u0441\u0430\u043A\u0441\u043E\u0444\u043E\u043D", "\u30C6\u30CA\u30FC\u30B5\u30C3\u30AF\u30B9", "\uD14C\uB108 \uC0C9\uC18C\uD3F0", "\u6B21\u4E2D\u97F3\u8428\u514B\u65AF", "\u0E40\u0E17\u0E40\u0E19\u0E2D\u0E23\u0E4C\u0E41\u0E0B\u0E01\u0E42\u0E0B\u0E42\u0E1F\u0E19"],
  "Flauta dulce contralto": ["Alto recorder", "Flauta doce contralto", "Fl\xFBte \xE0 bec alto", "Txirula altua", "\u0410\u043B\u044C\u0442\u043E\u0432\u0430\u044F \u0431\u043B\u043E\u043A\u0444\u043B\u0435\u0439\u0442\u0430", "\u30A2\u30EB\u30C8\u30EA\u30B3\u30FC\u30C0\u30FC", "\uC54C\uD1A0 \uB9AC\uCF54\uB354", "\u4E2D\u97F3\u7AD6\u7B1B", "\u0E2D\u0E31\u0E25\u0E42\u0E15\u0E23\u0E35\u0E04\u0E2D\u0E23\u0E4C\u0E40\u0E14\u0E2D\u0E23\u0E4C"],
  "Flauta dulce soprano": ["Soprano recorder", "Flauta doce soprano", "Fl\xFBte \xE0 bec soprano", "Txirula sopranoa", "\u0421\u043E\u043F\u0440\u0430\u043D\u043E\u0432\u0430\u044F \u0431\u043B\u043E\u043A\u0444\u043B\u0435\u0439\u0442\u0430", "\u30BD\u30D7\u30E9\u30CE\u30EA\u30B3\u30FC\u30C0\u30FC", "\uC18C\uD504\uB77C\uB178 \uB9AC\uCF54\uB354", "\u9AD8\u97F3\u7AD6\u7B1B", "\u0E42\u0E0B\u0E1B\u0E23\u0E32\u0E42\u0E19\u0E23\u0E35\u0E04\u0E2D\u0E23\u0E4C\u0E40\u0E14\u0E2D\u0E23\u0E4C"],
  "Flauta dulce tenor": ["Tenor recorder", "Flauta doce tenor", "Fl\xFBte \xE0 bec t\xE9nor", "Txirula tenorra", "\u0422\u0435\u043D\u043E\u0440\u043E\u0432\u0430\u044F \u0431\u043B\u043E\u043A\u0444\u043B\u0435\u0439\u0442\u0430", "\u30C6\u30CA\u30FC\u30EA\u30B3\u30FC\u30C0\u30FC", "\uD14C\uB108 \uB9AC\uCF54\uB354", "\u6B21\u4E2D\u97F3\u7AD6\u7B1B", "\u0E40\u0E17\u0E40\u0E19\u0E2D\u0E23\u0E4C\u0E23\u0E35\u0E04\u0E2D\u0E23\u0E4C\u0E40\u0E14\u0E2D\u0E23\u0E4C"],
  "Flauta dulce bajo": ["Bass recorder", "Flauta doce baixo", "Fl\xFBte \xE0 bec basse", "Txirula baxua", "\u0411\u0430\u0441\u043E\u0432\u0430\u044F \u0431\u043B\u043E\u043A\u0444\u043B\u0435\u0439\u0442\u0430", "\u30D0\u30B9\u30EA\u30B3\u30FC\u30C0\u30FC", "\uBCA0\uC774\uC2A4 \uB9AC\uCF54\uB354", "\u4F4E\u97F3\u7AD6\u7B1B", "\u0E40\u0E1A\u0E2A\u0E23\u0E35\u0E04\u0E2D\u0E23\u0E4C\u0E40\u0E14\u0E2D\u0E23\u0E4C"],
  Ocarina: ["Ocarina", "Ocarina", "Ocarina", "Okarina", "\u041E\u043A\u0430\u0440\u0438\u043D\u0430", "\u30AA\u30AB\u30EA\u30CA", "\uC624\uCE74\uB9AC\uB098", "\u9676\u7B1B", "\u0E42\u0E2D\u0E04\u0E32\u0E23\u0E34\u0E19\u0E32"],
  "Ocarina peque\xF1a": ["Small ocarina", "Ocarina pequena", "Petite ocarina", "Okarina txikia", "\u041C\u0430\u043B\u0435\u043D\u044C\u043A\u0430\u044F \u043E\u043A\u0430\u0440\u0438\u043D\u0430", "\u5C0F\u3055\u306A\u30AA\u30AB\u30EA\u30CA", "\uC791\uC740 \uC624\uCE74\uB9AC\uB098", "\u5C0F\u9676\u7B1B", "\u0E42\u0E2D\u0E04\u0E32\u0E23\u0E34\u0E19\u0E32\u0E40\u0E25\u0E47\u0E01"],
  "Campanas de mano": ["Hand chimes", "Sinos de m\xE3o", "Cloches \xE0 main", "Esku-kanpaiak", "\u0420\u0443\u0447\u043D\u044B\u0435 \u043A\u043E\u043B\u043E\u043A\u043E\u043B\u044C\u0447\u0438\u043A\u0438", "\u30CF\u30F3\u30C9\u30C1\u30E3\u30A4\u30E0", "\uD578\uB4DC \uCC28\uC784", "\u624B\u94C3", "\u0E41\u0E2E\u0E19\u0E14\u0E4C\u0E44\u0E0A\u0E21\u0E4C"],
  "Dan tranh": ["Dan tranh", "Dan tranh", "Dan tranh", "Dan tranh", "\u0414\u0430\u043D \u0447\u0430\u043D\u044C", "\u30C0\u30F3\u30FB\u30C1\u30E3\u30A4\u30F3", "\uB2E8\uC9E0", "\u8D8A\u5357\u7B5D", "\u0E14\u0E32\u0E19\u0E08\u0E31\u0E0D"],
  "Arpa folk": ["Folk harp", "Harpa folk", "Harpe celtique", "Folk harpa", "\u041D\u0430\u0440\u043E\u0434\u043D\u0430\u044F \u0430\u0440\u0444\u0430", "\u30D5\u30A9\u30FC\u30AF\u30CF\u30FC\u30D7", "\uD3EC\uD06C \uD558\uD504", "\u6C11\u8C23\u7AD6\u7434", "\u0E2E\u0E32\u0E23\u0E4C\u0E1B\u0E1E\u0E37\u0E49\u0E19\u0E1A\u0E49\u0E32\u0E19"],
  "Strumstick": ["Strumstick", "Strumstick", "Strumstick", "Strumstick", "\u0421\u0442\u0440\u0430\u043C\u0441\u0442\u0438\u043A", "\u30B9\u30C8\u30E9\u30E0\u30B9\u30C6\u30A3\u30C3\u30AF", "\uC2A4\uD2B8\uB7FC\uC2A4\uD2F1", "\u5F39\u62E8\u68D2", "\u0E2A\u0E15\u0E23\u0E31\u0E21\u0E2A\u0E15\u0E34\u0E01"],
  "Viol\xEDn pizzicato": ["Violin pizzicato", "Violino pizzicato", "Violon pizzicato", "Biolina pizzicato", "\u0421\u043A\u0440\u0438\u043F\u043A\u0430 \u043F\u0438\u0446\u0446\u0438\u043A\u0430\u0442\u043E", "\u30F4\u30A1\u30A4\u30AA\u30EA\u30F3\u30FB\u30D4\u30C3\u30C4\u30A3\u30AB\u30FC\u30C8", "\uBC14\uC774\uC62C\uB9B0 \uD53C\uCE58\uCE74\uD1A0", "\u5C0F\u63D0\u7434\u62E8\u5F26", "\u0E44\u0E27\u0E42\u0E2D\u0E25\u0E34\u0E19\u0E1E\u0E34\u0E0B\u0E0B\u0E34\u0E01\u0E32\u0E42\u0E15"],
  "Viola pizzicato": ["Viola pizzicato", "Viola pizzicato", "Alto pizzicato", "Biola pizzicato", "\u0410\u043B\u044C\u0442 \u043F\u0438\u0446\u0446\u0438\u043A\u0430\u0442\u043E", "\u30F4\u30A3\u30AA\u30E9\u30FB\u30D4\u30C3\u30C4\u30A3\u30AB\u30FC\u30C8", "\uBE44\uC62C\uB77C \uD53C\uCE58\uCE74\uD1A0", "\u4E2D\u63D0\u7434\u62E8\u5F26", "\u0E27\u0E34\u0E42\u0E2D\u0E25\u0E32\u0E1E\u0E34\u0E0B\u0E0B\u0E34\u0E01\u0E32\u0E42\u0E15"],
  "Copas de vidrio": ["Wine glasses", "Ta\xE7as de vidro", "Verres chantants", "Beirazko kopak", "\u041F\u043E\u044E\u0449\u0438\u0435 \u0431\u043E\u043A\u0430\u043B\u044B", "\u30B0\u30E9\u30B9\u30CF\u30FC\u30D7", "\uC640\uC778\uC794", "\u73BB\u7483\u676F", "\u0E41\u0E01\u0E49\u0E27\u0E44\u0E27\u0E19\u0E4C"],
  "Piano vertical": ["Upright piano", "Piano vertical", "Piano droit", "Piano bertikala", "\u041F\u0438\u0430\u043D\u0438\u043D\u043E", "\u30A2\u30C3\u30D7\u30E9\u30A4\u30C8\u30D4\u30A2\u30CE", "\uC5C5\uB77C\uC774\uD2B8 \uD53C\uC544\uB178", "\u7ACB\u5F0F\u94A2\u7434", "\u0E2D\u0E31\u0E1B\u0E44\u0E23\u0E15\u0E4C\u0E40\u0E1B\u0E35\u0E22\u0E42\u0E19"],
  Tuba: ["Tuba", "Tuba", "Tuba", "Tuba", "\u0422\u0443\u0431\u0430", "\u30C1\u30E5\u30FC\u30D0", "\uD29C\uBC14", "\u5927\u53F7", "\u0E17\u0E39\u0E1A\u0E32"],
  "P\xEDccolo": ["Piccolo", "Flautim", "Piccolo", "Pikoloa", "\u0424\u043B\u0435\u0439\u0442\u0430-\u043F\u0438\u043A\u043A\u043E\u043B\u043E", "\u30D4\u30C3\u30B3\u30ED", "\uD53C\uCF5C\uB85C", "\u77ED\u7B1B", "\u0E1E\u0E34\u0E04\u0E42\u0E04\u0E42\u0E25"],
  Saxello: ["Saxello", "Saxello", "Saxello", "Saxelloa", "\u0421\u0430\u043A\u0441\u044D\u043B\u043B\u043E", "\u30B5\u30AF\u30BB\u30ED", "\uC0C9\uC140\uB85C", "\u5F2F\u7BA1\u9AD8\u97F3\u8428\u514B\u65AF", "\u0E41\u0E0B\u0E01\u0E40\u0E0B\u0E25\u0E42\u0E25"],
  Oboe: ["Oboe", "Obo\xE9", "Hautbois", "Oboea", "\u0413\u043E\u0431\u043E\u0439", "\u30AA\u30FC\u30DC\u30A8", "\uC624\uBCF4\uC5D0", "\u53CC\u7C27\u7BA1", "\u0E42\u0E2D\u0E42\u0E1A"],
  Clarinete: ["Clarinet", "Clarinete", "Clarinette", "Klarinetea", "\u041A\u043B\u0430\u0440\u043D\u0435\u0442", "\u30AF\u30E9\u30EA\u30CD\u30C3\u30C8", "\uD074\uB77C\uB9AC\uB137", "\u5355\u7C27\u7BA1", "\u0E04\u0E25\u0E32\u0E23\u0E34\u0E40\u0E19\u0E47\u0E15"],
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
  // los dos efectos del final (2026-12-30)
  FX: ["FX", "FX", "FX", "FX", "FX", "FX", "FX", "FX", "FX"],
  "FX 1": ["FX 1", "FX 1", "FX 1", "FX 1", "FX 1", "FX 1", "FX 1", "FX 1", "FX 1"],
  "FX 2": ["FX 2", "FX 2", "FX 2", "FX 2", "FX 2", "FX 2", "FX 2", "FX 2", "FX 2"],
  Sal\u00F3n: ["Hall", "Sal\xE3o", "Salle", "Aretoa", "\u0417\u0430\u043B", "\u30DB\u30FC\u30EB", "\uD640", "\u5927\u5385", "\u0E2E\u0E2D\u0E25\u0E25\u0E4C"],
  Cuarto: ["Room", "Quarto", "Pi\xE8ce", "Gela", "\u041A\u043E\u043C\u043D\u0430\u0442\u0430", "\u30EB\u30FC\u30E0", "\uB8F8", "\u623F\u95F4", "\u0E2B\u0E49\u0E2D\u0E07"],
  Eco: ["Echo", "Eco", "\xC9cho", "Oihartzuna", "\u042D\u0445\u043E", "\u30A8\u30B3\u30FC", "\uC5D0\uCF54", "\u56DE\u58F0", "\u0E40\u0E2D\u0E04\u0E42\u0E04"],
  "Eco cruzado": ["Cross echo", "Eco cruzado", "\xC9cho crois\xE9", "Oihartzun gurutzatua", "\u041F\u0435\u0440\u0435\u043A\u0440\u0451\u0441\u0442\u043D\u043E\u0435 \u044D\u0445\u043E", "\u30AF\u30ED\u30B9\u30A8\u30B3\u30FC", "\uD06C\uB85C\uC2A4 \uC5D0\uCF54", "\u4EA4\u53C9\u56DE\u58F0", "\u0E40\u0E2D\u0E04\u0E42\u0E04\u0E44\u0E02\u0E27\u0E49"],
  "Conexi\xF3n de los efectos": ["Effects routing", "Liga\xE7\xE3o dos efeitos", "Branchement des effets", "Efektuen konexioa", "\u0421\u043E\u0435\u0434\u0438\u043D\u0435\u043D\u0438\u0435 \u044D\u0444\u0444\u0435\u043A\u0442\u043E\u0432", "\u30A8\u30D5\u30A7\u30AF\u30C8\u306E\u63A5\u7D9A", "\uC774\uD399\uD2B8 \uC5F0\uACB0", "\u6548\u679C\u8FDE\u63A5", "\u0E01\u0E32\u0E23\u0E15\u0E48\u0E2D\u0E40\u0E2D\u0E1F\u0E40\u0E1F\u0E01\u0E15\u0E4C"],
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
  ],
  // --- Mütrongün (2026-12-01): el tambor calculado (rapiman/Mvtrongvn)
  "Crom\xE1tico": ["Chromatic", "Crom\xE1tico", "Chromatique", "Kromatikoa", "\u0425\u0440\u043E\u043C\u0430\u0442\u0438\u0447\u0435\u0441\u043A\u0438\u0439", "\u30AF\u30ED\u30DE\u30C1\u30C3\u30AF", "\uD06C\uB85C\uB9E4\uD2F1", "\u534A\u97F3\u9636", "\u0E42\u0E04\u0E23\u0E21\u0E32\u0E15\u0E34\u0E01"],
  "Tambor": ["Drum", "Tambor", "Tambour", "Danborra", "\u0411\u0430\u0440\u0430\u0431\u0430\u043D", "\u30C9\u30E9\u30E0", "\uB4DC\uB7FC", "\u9F13", "\u0E01\u0E25\u0E2D\u0E07"],
  "Tensi\xF3n": ["Tension", "Tens\xE3o", "Tension", "Tentsioa", "\u041D\u0430\u0442\u044F\u0436\u0435\u043D\u0438\u0435", "\u5F35\u308A", "\uC7A5\uB825", "\u5F20\u529B", "\u0E04\u0E27\u0E32\u0E21\u0E15\u0E36\u0E07"],
  "Retumbo": ["Ring", "Resson\xE2ncia", "R\xE9sonance", "Durundia", "\u0413\u0443\u043B", "\u97FF\u304D", "\uC6B8\uB9BC", "\u5171\u9E23", "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E01\u0E49\u0E2D\u0E07"],
  "Ca\xEDda de altura": ["Pitch drop", "Queda de altura", "Chute de hauteur", "Altuera-jaitsiera", "\u0421\u043F\u0430\u0434 \u0432\u044B\u0441\u043E\u0442\u044B", "\u30D4\u30C3\u30C1\u306E\u4E0B\u964D", "\uD53C\uCE58 \uD558\uAC15", "\u97F3\u9AD8\u4E0B\u6ED1", "\u0E01\u0E32\u0E23\u0E15\u0E01\u0E02\u0E2D\u0E07\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07"],
  "Duraci\xF3n de la ca\xEDda": ["Drop time", "Dura\xE7\xE3o da queda", "Dur\xE9e de la chute", "Jaitsieraren iraupena", "\u0414\u043B\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0441\u0442\u044C \u0441\u043F\u0430\u0434\u0430", "\u4E0B\u964D\u306E\u9577\u3055", "\uD558\uAC15 \uC2DC\uAC04", "\u4E0B\u6ED1\u65F6\u957F", "\u0E23\u0E30\u0E22\u0E30\u0E40\u0E27\u0E25\u0E32\u0E01\u0E32\u0E23\u0E15\u0E01"],
  "Nivel del golpe": ["Hit level", "N\xEDvel do golpe", "Niveau du coup", "Kolpearen maila", "\u0423\u0440\u043E\u0432\u0435\u043D\u044C \u0443\u0434\u0430\u0440\u0430", "\u6253\u6483\u306E\u30EC\u30D9\u30EB", "\uD0C0\uACA9 \uB808\uBCA8", "\u51FB\u6253\u7535\u5E73", "\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E15\u0E35"],
  "Ca\xEDda del golpe": ["Hit decay", "Queda do golpe", "Chute du coup", "Kolpearen jaitsiera", "\u0421\u043F\u0430\u0434 \u0443\u0434\u0430\u0440\u0430", "\u6253\u6483\u306E\u30C7\u30A3\u30B1\u30A4", "\uD0C0\uACA9 \uB514\uCF00\uC774", "\u51FB\u6253\u8870\u51CF", "\u0E14\u0E35\u0E40\u0E04\u0E22\u0E4C\u0E02\u0E2D\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E15\u0E35"],
  "Subida": ["Rise", "Subida", "Mont\xE9e", "Igoera", "\u041D\u0430\u0440\u0430\u0441\u0442\u0430\u043D\u0438\u0435", "\u7ACB\u3061\u4E0A\u304C\u308A", "\uC0C1\uC2B9", "\u8D77\u97F3", "\u0E01\u0E32\u0E23\u0E44\u0E15\u0E48\u0E02\u0E36\u0E49\u0E19"],
  "Corte del retumbo": ["Ring cutoff", "Corte da resson\xE2ncia", "Seuil de r\xE9sonance", "Durundiaren muga", "\u041F\u043E\u0440\u043E\u0433 \u0433\u0443\u043B\u0430", "\u97FF\u304D\u306E\u5883\u76EE", "\uC6B8\uB9BC \uACBD\uACC4", "\u5171\u9E23\u5206\u754C", "\u0E08\u0E38\u0E14\u0E40\u0E23\u0E34\u0E48\u0E21\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E01\u0E49\u0E2D\u0E07"],
  "Inclinaci\xF3n": ["Tilt", "Inclina\xE7\xE3o", "Inclinaison", "Inklinazioa", "\u041D\u0430\u043A\u043B\u043E\u043D", "\u50BE\u304D", "\uAE30\uC6B8\uAE30", "\u503E\u659C", "\u0E04\u0E27\u0E32\u0E21\u0E40\u0E2D\u0E35\u0E22\u0E07"],
  "Saturar": ["Saturate", "Saturar", "Saturer", "Saturatu", "\u041D\u0430\u0441\u044B\u0449\u0435\u043D\u0438\u0435", "\u30B5\u30C1\u30E5\u30EC\u30FC\u30B7\u30E7\u30F3", "\uC0C8\uCD94\uB808\uC774\uC158", "\u9971\u548C", "\u0E41\u0E0B\u0E17\u0E39\u0E40\u0E23\u0E15"],
  "Nivel del roce": ["Scrape level", "N\xEDvel do ro\xE7ar", "Niveau du frottement", "Igurtziaren maila", "\u0423\u0440\u043E\u0432\u0435\u043D\u044C \u0448\u043E\u0440\u043E\u0445\u0430", "\u64E6\u308C\u306E\u30EC\u30D9\u30EB", "\uB9C8\uCC30 \uB808\uBCA8", "\u6469\u64E6\u7535\u5E73", "\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E14\u0E2A\u0E35"],
  "Ca\xEDda del roce": ["Scrape decay", "Queda do ro\xE7ar", "Chute du frottement", "Igurtziaren jaitsiera", "\u0421\u043F\u0430\u0434 \u0448\u043E\u0440\u043E\u0445\u0430", "\u64E6\u308C\u306E\u30C7\u30A3\u30B1\u30A4", "\uB9C8\uCC30 \uB514\uCF00\uC774", "\u6469\u64E6\u8870\u51CF", "\u0E14\u0E35\u0E40\u0E04\u0E22\u0E4C\u0E02\u0E2D\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E14\u0E2A\u0E35"],
  "Banda del roce": ["Scrape band", "Banda do ro\xE7ar", "Bande du frottement", "Igurtziaren banda", "\u041F\u043E\u043B\u043E\u0441\u0430 \u0448\u043E\u0440\u043E\u0445\u0430", "\u64E6\u308C\u306E\u5E2F\u57DF", "\uB9C8\uCC30 \uB300\uC5ED", "\u6469\u64E6\u9891\u5E26", "\u0E22\u0E48\u0E32\u0E19\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E14\u0E2A\u0E35"],
  "Kultrun": ["Kultrun", "Kultrun", "Kultrun", "Kultrun", "\u041A\u0443\u043B\u0442\u0440\u0443\u043D", "\u30AF\u30EB\u30C8\u30A5\u30F3", "\uCFE8\uD2B8\uB8EC", "\u5E93\u5C14\u7279\u4F26\u9F13", "\u0E01\u0E38\u0E25\u0E15\u0E23\u0E38\u0E19"],
  "Kultrun 35 cm": ["Kultrun 35 cm", "Kultrun 35 cm", "Kultrun 35 cm", "Kultrun 35 cm", "\u041A\u0443\u043B\u0442\u0440\u0443\u043D 35 \u0441\u043C", "\u30AF\u30EB\u30C8\u30A5\u30F3 35 cm", "\uCFE8\uD2B8\uB8EC 35 cm", "\u5E93\u5C14\u7279\u4F26\u9F13 35 \u5398\u7C73", "\u0E01\u0E38\u0E25\u0E15\u0E23\u0E38\u0E19 35 \u0E0B\u0E21."],
  "Kultrun 45 cm": ["Kultrun 45 cm", "Kultrun 45 cm", "Kultrun 45 cm", "Kultrun 45 cm", "\u041A\u0443\u043B\u0442\u0440\u0443\u043D 45 \u0441\u043C", "\u30AF\u30EB\u30C8\u30A5\u30F3 45 cm", "\uCFE8\uD2B8\uB8EC 45 cm", "\u5E93\u5C14\u7279\u4F26\u9F13 45 \u5398\u7C73", "\u0E01\u0E38\u0E25\u0E15\u0E23\u0E38\u0E19 45 \u0E0B\u0E21."],
  "Kultrun 50 cm": ["Kultrun 50 cm", "Kultrun 50 cm", "Kultrun 50 cm", "Kultrun 50 cm", "\u041A\u0443\u043B\u0442\u0440\u0443\u043D 50 \u0441\u043C", "\u30AF\u30EB\u30C8\u30A5\u30F3 50 cm", "\uCFE8\uD2B8\uB8EC 50 cm", "\u5E93\u5C14\u7279\u4F26\u9F13 50 \u5398\u7C73", "\u0E01\u0E38\u0E25\u0E15\u0E23\u0E38\u0E19 50 \u0E0B\u0E21."],
  "Kultrun viejo": ["Old kultrun", "Kultrun antigo", "Vieux kultrun", "Kultrun zaharra", "\u0421\u0442\u0430\u0440\u044B\u0439 \u043A\u0443\u043B\u0442\u0440\u0443\u043D", "\u53E4\u3044\u30AF\u30EB\u30C8\u30A5\u30F3", "\uC624\uB798\uB41C \uCFE8\uD2B8\uB8EC", "\u65E7\u5E93\u5C14\u7279\u4F26\u9F13", "\u0E01\u0E38\u0E25\u0E15\u0E23\u0E38\u0E19\u0E40\u0E01\u0E48\u0E32"],
  "Kultrun f\xEDsico, con lana": ["Physical kultrun, with wool", "Kultrun f\xEDsico, com l\xE3", "Kultrun physique, avec laine", "Kultrun fisikoa, artilearekin", "\u0424\u0438\u0437\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u043A\u0443\u043B\u0442\u0440\u0443\u043D, \u0441 \u0448\u0435\u0440\u0441\u0442\u044C\u044E", "\u7269\u7406\u30E2\u30C7\u30EB\u306E\u30AF\u30EB\u30C8\u30A5\u30F3\u3001\u30A6\u30FC\u30EB\u3042\u308A", "\uBB3C\uB9AC \uBAA8\uB378 \uCFE8\uD2B8\uB8EC, \uC591\uBAA8 \uC788\uC74C", "\u7269\u7406\u6A21\u578B\u5E93\u5C14\u7279\u4F26\u9F13\uFF0C\u6709\u7F8A\u6BDB", "\u0E01\u0E38\u0E25\u0E15\u0E23\u0E38\u0E19\u0E41\u0E1A\u0E1A\u0E08\u0E33\u0E25\u0E2D\u0E07\u0E01\u0E32\u0E22\u0E20\u0E32\u0E1E \u0E21\u0E35\u0E02\u0E19\u0E41\u0E01\u0E30"],
  "Kultrun f\xEDsico, sin lana": ["Physical kultrun, without wool", "Kultrun f\xEDsico, sem l\xE3", "Kultrun physique, sans laine", "Kultrun fisikoa, artilerik gabe", "\u0424\u0438\u0437\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u043A\u0443\u043B\u0442\u0440\u0443\u043D, \u0431\u0435\u0437 \u0448\u0435\u0440\u0441\u0442\u0438", "\u7269\u7406\u30E2\u30C7\u30EB\u306E\u30AF\u30EB\u30C8\u30A5\u30F3\u3001\u30A6\u30FC\u30EB\u306A\u3057", "\uBB3C\uB9AC \uBAA8\uB378 \uCFE8\uD2B8\uB8EC, \uC591\uBAA8 \uC5C6\uC74C", "\u7269\u7406\u6A21\u578B\u5E93\u5C14\u7279\u4F26\u9F13\uFF0C\u65E0\u7F8A\u6BDB", "\u0E01\u0E38\u0E25\u0E15\u0E23\u0E38\u0E19\u0E41\u0E1A\u0E1A\u0E08\u0E33\u0E25\u0E2D\u0E07\u0E01\u0E32\u0E22\u0E20\u0E32\u0E1E \u0E44\u0E21\u0E48\u0E21\u0E35\u0E02\u0E19\u0E41\u0E01\u0E30"],
  "Kultrun f\xEDsico": ["Physical kultrun", "Kultrun f\xEDsico", "Kultrun physique", "Kultrun fisikoa", "\u0424\u0438\u0437\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u043A\u0443\u043B\u0442\u0440\u0443\u043D", "\u7269\u7406\u30E2\u30C7\u30EB\u306E\u30AF\u30EB\u30C8\u30A5\u30F3", "\uBB3C\uB9AC \uBAA8\uB378 \uCFE8\uD2B8\uB8EC", "\u7269\u7406\u6A21\u578B\u5E93\u5C14\u7279\u4F26\u9F13", "\u0E01\u0E38\u0E25\u0E15\u0E23\u0E38\u0E19\u0E41\u0E1A\u0E1A\u0E08\u0E33\u0E25\u0E2D\u0E07\u0E01\u0E32\u0E22\u0E20\u0E32\u0E1E"],
  "Lana": ["Wool", "L\xE3", "Laine", "Artilea", "\u0428\u0435\u0440\u0441\u0442\u044C", "\u30A6\u30FC\u30EB", "\uC591\uBAA8", "\u7F8A\u6BDB", "\u0E02\u0E19\u0E41\u0E01\u0E30"],
  "Lugar": ["Spot", "Lugar", "Endroit", "Lekua", "\u041C\u0435\u0441\u0442\u043E", "\u53E9\u304F\u4F4D\u7F6E", "\uC704\uCE58", "\u4F4D\u7F6E", "\u0E15\u0E33\u0E41\u0E2B\u0E19\u0E48\u0E07"],
  "Cuenco": ["Bowl", "Tigela", "Bol", "Ontzia", "\u0427\u0430\u0448\u0430", "\u80F4", "\uBAB8\uD1B5", "\u9F13\u8EAB", "\u0E15\u0E31\u0E27\u0E01\u0E25\u0E2D\u0E07"],
  "Di\xE1metro": ["Diameter", "Di\xE2metro", "Diam\xE8tre", "Diametroa", "\u0414\u0438\u0430\u043C\u0435\u0442\u0440", "\u76F4\u5F84", "\uC9C0\uB984", "\u76F4\u5F84", "\u0E40\u0E2A\u0E49\u0E19\u0E1C\u0E48\u0E32\u0E19\u0E28\u0E39\u0E19\u0E22\u0E4C\u0E01\u0E25\u0E32\u0E07"],
  "Alto": ["Height", "Altura", "Hauteur", "Altuera", "\u0412\u044B\u0441\u043E\u0442\u0430", "\u9AD8\u3055", "\uB192\uC774", "\u9AD8\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E2A\u0E39\u0E07"],
  "Fondo": ["Base", "Fundo", "Fond", "Hondoa", "\u0414\u043D\u043E", "\u5E95", "\uBC14\uB2E5", "\u5E95\u90E8", "\u0E01\u0E49\u0E19"],
  "Grosor": ["Thickness", "Espessura", "\xC9paisseur", "Lodiera", "\u0422\u043E\u043B\u0449\u0438\u043D\u0430", "\u539A\u3055", "\uB450\uAED8", "\u539A\u5EA6", "\u0E04\u0E27\u0E32\u0E21\u0E2B\u0E19\u0E32"],
  "\xC1lamo": ["Poplar", "Choupo", "Peuplier", "Makala", "\u0422\u043E\u043F\u043E\u043B\u044C", "\u30DD\u30D7\u30E9", "\uD3EC\uD50C\uB7EC", "\u6768\u6728", "\u0E1B\u0E47\u0E2D\u0E1B\u0E25\u0E32\u0E23\u0E4C"],
  "Pino": ["Pine", "Pinho", "Pin", "Pinua", "\u0421\u043E\u0441\u043D\u0430", "\u677E", "\uC18C\uB098\uBB34", "\u677E\u6728", "\u0E2A\u0E19"],
  "Avellano": ["Chilean hazel", "Avel\xE3-chilena", "Noisetier du Chili", "Txileko hurritza", "\u0427\u0438\u043B\u0438\u0439\u0441\u043A\u0438\u0439 \u043E\u0440\u0435\u0448\u043D\u0438\u043A", "\u30C1\u30EA\u30CF\u30B7\u30D0\u30DF", "\uCE60\uB808 \uAC1C\uC554\uB098\uBB34", "\u667A\u5229\u699B", "\u0E40\u0E2E\u0E40\u0E0B\u0E25\u0E0A\u0E34\u0E25\u0E35"],
  "Canelo": ["Canelo", "Canelo", "Canelo", "Canelo", "\u041A\u0430\u043D\u0435\u043B\u043E", "\u30AB\u30CD\u30ED", "\uCE74\uB12C\uB85C", "\u667A\u5229\u6797\u4ED9", "\u0E04\u0E32\u0E40\u0E19\u0E42\u0E25"],
  "Laurel": ["Chilean laurel", "Louro-chileno", "Laurier du Chili", "Txileko ereinotza", "\u0427\u0438\u043B\u0438\u0439\u0441\u043A\u0438\u0439 \u043B\u0430\u0432\u0440", "\u30C1\u30EA\u30B2\u30C3\u30B1\u30A4\u30B8\u30E5", "\uCE60\uB808 \uC6D4\uACC4\uC218", "\u667A\u5229\u6708\u6842", "\u0E25\u0E2D\u0E40\u0E23\u0E25\u0E0A\u0E34\u0E25\u0E35"],
  "Tepa": ["Tepa", "Tepa", "Tepa", "Tepa", "\u0422\u0435\u043F\u0430", "\u30C6\u30D1", "\uD14C\uD30C", "\u7279\u5E15", "\u0E40\u0E15\u0E1B\u0E32"],
  "Lingue": ["Lingue", "Lingue", "Lingue", "Lingue", "\u041B\u0438\u043D\u0433\u0432\u0435", "\u30EA\u30F3\u30B2", "\uB9C1\uAC8C", "\u6797\u683C", "\u0E25\u0E34\u0E07\u0E40\u0E01"],
  "Bater\xEDa completa": ["Full drum kit", "Bateria completa", "Batterie compl\xE8te", "Bateria osoa", "\u041F\u043E\u043B\u043D\u0430\u044F \u0443\u0441\u0442\u0430\u043D\u043E\u0432\u043A\u0430", "\u30D5\u30EB\u30C9\u30E9\u30E0\u30AD\u30C3\u30C8", "\uC804\uCCB4 \uB4DC\uB7FC \uC138\uD2B8", "\u5B8C\u6574\u9F13\u7EC4", "\u0E01\u0E25\u0E2D\u0E07\u0E0A\u0E38\u0E14\u0E40\u0E15\u0E47\u0E21"],
  "Kultrun f\xEDsico, vara pelada": ["Physical kultrun, bare stick", "Kultrun f\xEDsico, baqueta nua", "Kultrun physique, baguette nue", "Kultrun fisikoa, makila biluzia", "\u0424\u0438\u0437\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u043A\u0443\u043B\u0442\u0440\u0443\u043D, \u0433\u043E\u043B\u0430\u044F \u043F\u0430\u043B\u043E\u0447\u043A\u0430", "\u7269\u7406\u30E2\u30C7\u30EB\u306E\u30AF\u30EB\u30C8\u30A5\u30F3\u3001\u7D20\u306E\u3070\u3061", "\uBB3C\uB9AC \uBAA8\uB378 \uCFE8\uD2B8\uB8EC, \uB9E8 \uCC44", "\u7269\u7406\u6A21\u578B\u5E93\u5C14\u7279\u4F26\u9F13\uFF0C\u5149\u9F13\u69CC", "\u0E01\u0E38\u0E25\u0E15\u0E23\u0E38\u0E19\u0E41\u0E1A\u0E1A\u0E08\u0E33\u0E25\u0E2D\u0E07\u0E01\u0E32\u0E22\u0E20\u0E32\u0E1E \u0E44\u0E21\u0E49\u0E40\u0E1B\u0E25\u0E48\u0E32"],
  "Kultrun f\xEDsico, media lana": ["Physical kultrun, half wool", "Kultrun f\xEDsico, meia l\xE3", "Kultrun physique, mi-laine", "Kultrun fisikoa, artile erdia", "\u0424\u0438\u0437\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u043A\u0443\u043B\u0442\u0440\u0443\u043D, \u043F\u043E\u043B\u0448\u0435\u0440\u0441\u0442\u0438", "\u7269\u7406\u30E2\u30C7\u30EB\u306E\u30AF\u30EB\u30C8\u30A5\u30F3\u3001\u30A6\u30FC\u30EB\u534A\u5206", "\uBB3C\uB9AC \uBAA8\uB378 \uCFE8\uD2B8\uB8EC, \uC591\uBAA8 \uBC18", "\u7269\u7406\u6A21\u578B\u5E93\u5C14\u7279\u4F26\u9F13\uFF0C\u534A\u7F8A\u6BDB", "\u0E01\u0E38\u0E25\u0E15\u0E23\u0E38\u0E19\u0E41\u0E1A\u0E1A\u0E08\u0E33\u0E25\u0E2D\u0E07\u0E01\u0E32\u0E22\u0E20\u0E32\u0E1E \u0E02\u0E19\u0E41\u0E01\u0E30\u0E04\u0E23\u0E36\u0E48\u0E07\u0E2B\u0E19\u0E36\u0E48\u0E07"],
  "Kultrun f\xEDsico, aflojado": ["Physical kultrun, loosened", "Kultrun f\xEDsico, afrouxado", "Kultrun physique, d\xE9tendu", "Kultrun fisikoa, lasatua", "\u0424\u0438\u0437\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u043A\u0443\u043B\u0442\u0440\u0443\u043D, \u043E\u0441\u043B\u0430\u0431\u043B\u0435\u043D\u043D\u044B\u0439", "\u7269\u7406\u30E2\u30C7\u30EB\u306E\u30AF\u30EB\u30C8\u30A5\u30F3\u3001\u7DE9\u3081", "\uBB3C\uB9AC \uBAA8\uB378 \uCFE8\uD2B8\uB8EC, \uB290\uC2A8\uD558\uAC8C", "\u7269\u7406\u6A21\u578B\u5E93\u5C14\u7279\u4F26\u9F13\uFF0C\u653E\u677E", "\u0E01\u0E38\u0E25\u0E15\u0E23\u0E38\u0E19\u0E41\u0E1A\u0E1A\u0E08\u0E33\u0E25\u0E2D\u0E07\u0E01\u0E32\u0E22\u0E20\u0E32\u0E1E \u0E2B\u0E22\u0E48\u0E2D\u0E19"],
  "Kultrun f\xEDsico, estirado": ["Physical kultrun, tightened", "Kultrun f\xEDsico, esticado", "Kultrun physique, tendu", "Kultrun fisikoa, tenkatua", "\u0424\u0438\u0437\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u043A\u0443\u043B\u0442\u0440\u0443\u043D, \u043D\u0430\u0442\u044F\u043D\u0443\u0442\u044B\u0439", "\u7269\u7406\u30E2\u30C7\u30EB\u306E\u30AF\u30EB\u30C8\u30A5\u30F3\u3001\u5F35\u308A", "\uBB3C\uB9AC \uBAA8\uB378 \uCFE8\uD2B8\uB8EC, \uD33D\uD33D\uD558\uAC8C", "\u7269\u7406\u6A21\u578B\u5E93\u5C14\u7279\u4F26\u9F13\uFF0C\u7EF7\u7D27", "\u0E01\u0E38\u0E25\u0E15\u0E23\u0E38\u0E19\u0E41\u0E1A\u0E1A\u0E08\u0E33\u0E25\u0E2D\u0E07\u0E01\u0E32\u0E22\u0E20\u0E32\u0E1E \u0E15\u0E36\u0E07"],
  "Ese archivo no es un preset de M\xFCtrong\xFCn": ["That file is not a M\xFCtrong\xFCn preset", "Esse arquivo n\xE3o \xE9 um preset do M\xFCtrong\xFCn", "Ce fichier n\u2019est pas un preset de M\xFCtrong\xFCn", "Fitxategi hori ez da M\xFCtrong\xFCn-en preset bat", "\u042D\u0442\u043E\u0442 \u0444\u0430\u0439\u043B \u043D\u0435 \u043F\u0440\u0435\u0441\u0435\u0442 M\xFCtrong\xFCn", "\u305D\u306E\u30D5\u30A1\u30A4\u30EB\u306FM\xFCtrong\xFCn\u306E\u30D7\u30EA\u30BB\u30C3\u30C8\u3067\u306F\u3042\u308A\u307E\u305B\u3093", "\uADF8 \uD30C\uC77C\uC740 M\xFCtrong\xFCn \uD504\uB9AC\uC14B\uC774 \uC544\uB2D9\uB2C8\uB2E4", "\u8BE5\u6587\u4EF6\u4E0D\u662F M\xFCtrong\xFCn \u9884\u8BBE", "\u0E44\u0E1F\u0E25\u0E4C\u0E19\u0E31\u0E49\u0E19\u0E44\u0E21\u0E48\u0E43\u0E0A\u0E48\u0E1E\u0E23\u0E35\u0E40\u0E0B\u0E47\u0E15\u0E02\u0E2D\u0E07 M\xFCtrong\xFCn"],
  "Tumba larga 1": ["Long tumba 1", "Tumba longa 1", "Tumba longue 1", "Tumba luzea 1", "\u0414\u043B\u0438\u043D\u043D\u0430\u044F \u0442\u0443\u043C\u0431\u0430 1", "\u30ED\u30F3\u30B0\u30C8\u30A5\u30F3\u30D0 1", "\uB871 \uD23C\uBC14 1", "\u957F\u901A\u5DF4\u9F13 1", "\u0E17\u0E38\u0E21\u0E1A\u0E32\u0E22\u0E32\u0E27 1"],
  "Supertumba": ["Supertumba", "Supertumba", "Supertumba", "Supertumba", "\u0421\u0443\u043F\u0435\u0440\u0442\u0443\u043C\u0431\u0430", "\u30B9\u30FC\u30D1\u30FC\u30C8\u30A5\u30F3\u30D0", "\uC288\uD37C\uD23C\uBC14", "\u8D85\u5927\u901A\u5DF4\u9F13", "\u0E0B\u0E39\u0E40\u0E1B\u0E2D\u0E23\u0E4C\u0E17\u0E38\u0E21\u0E1A\u0E32"],
  "Tumba": ["Tumba", "Tumba", "Tumba", "Tumba", "\u0422\u0443\u043C\u0431\u0430", "\u30C8\u30A5\u30F3\u30D0", "\uD23C\uBC14", "\u901A\u5DF4\u9F13", "\u0E17\u0E38\u0E21\u0E1A\u0E32"],
  "Conga 3-2": ["Conga 3-2", "Conga 3-2", "Conga 3-2", "Conga 3-2", "\u041A\u043E\u043D\u0433\u0430 3-2", "\u30B3\u30F3\u30AC 3-2", "\uCF69\uAC00 3-2", "\u5EB7\u52A0\u9F13 3-2", "\u0E04\u0E2D\u0E07\u0E01\u0E49\u0E32 3-2"],
  "Quinto": ["Quinto", "Quinto", "Quinto", "Quinto", "\u041A\u0438\u043D\u0442\u043E", "\u30AD\u30F3\u30C8", "\uD0A8\uD1A0", "\u91D1\u6258\u9F13", "\u0E01\u0E34\u0E19\u0E42\u0E15"],
  "Requinto": ["Requinto", "Requinto", "Requinto", "Requinto", "\u0420\u0435\u043A\u0438\u043D\u0442\u043E", "\u30EC\u30AD\u30F3\u30C8", "\uB808\uD0A8\uD1A0", "\u96F7\u91D1\u6258\u9F13", "\u0E40\u0E23\u0E01\u0E34\u0E19\u0E42\u0E15"],
  "Ricardo": ["Ricardo", "Ricardo", "Ricardo", "Ricardo", "\u0420\u0438\u043A\u0430\u0440\u0434\u043E", "\u30EA\u30AB\u30EB\u30C9", "\uB9AC\uCE74\uB974\uB3C4", "\u91CC\u5361\u591A\u9F13", "\u0E23\u0E34\u0E01\u0E32\u0E23\u0E4C\u0E42\u0E14"],
  "Bongo 1": ["Bongo 1", "Bong\xF4 1", "Bongo 1", "Bongoa 1", "\u0411\u043E\u043D\u0433\u043E 1", "\u30DC\u30F3\u30B4 1", "\uBD09\uACE0 1", "\u90A6\u6208\u9F13 1", "\u0E1A\u0E2D\u0E07\u0E42\u0E01 1"],
  "Bongo 2": ["Bongo 2", "Bong\xF4 2", "Bongo 2", "Bongoa 2", "\u0411\u043E\u043D\u0433\u043E 2", "\u30DC\u30F3\u30B4 2", "\uBD09\uACE0 2", "\u90A6\u6208\u9F13 2", "\u0E1A\u0E2D\u0E07\u0E42\u0E01 2"],
  "Bongo 3": ["Bongo 3", "Bong\xF4 3", "Bongo 3", "Bongoa 3", "\u0411\u043E\u043D\u0433\u043E 3", "\u30DC\u30F3\u30B4 3", "\uBD09\uACE0 3", "\u90A6\u6208\u9F13 3", "\u0E1A\u0E2D\u0E07\u0E42\u0E01 3"],
  "Bombo tipo 808": ["808-style kick", "Bumbo tipo 808", "Grosse caisse type 808", "808 motako danbor handia", "\u0411\u043E\u0447\u043A\u0430 \u0442\u0438\u043F\u0430 808", "808\u98A8\u30AD\u30C3\u30AF", "808 \uC2A4\uD0C0\uC77C \uD0A5", "808 \u98CE\u683C\u5E95\u9F13", "\u0E01\u0E23\u0E30\u0E40\u0E14\u0E37\u0E48\u0E2D\u0E07\u0E41\u0E1A\u0E1A 808"],
  "Bombo tipo 909": ["909-style kick", "Bumbo tipo 909", "Grosse caisse type 909", "909 motako danbor handia", "\u0411\u043E\u0447\u043A\u0430 \u0442\u0438\u043F\u0430 909", "909\u98A8\u30AD\u30C3\u30AF", "909 \uC2A4\uD0C0\uC77C \uD0A5", "909 \u98CE\u683C\u5E95\u9F13", "\u0E01\u0E23\u0E30\u0E40\u0E14\u0E37\u0E48\u0E2D\u0E07\u0E41\u0E1A\u0E1A 909"],
  "Tama\xF1o y ca\xEDda": ["Size & drop", "Tamanho e queda", "Taille et chute", "Tamaina eta jaitsiera", "\u0420\u0430\u0437\u043C\u0435\u0440 \u0438 \u0441\u043F\u0430\u0434", "\u30B5\u30A4\u30BA\u3068\u4E0B\u964D", "\uD06C\uAE30\uC640 \uD558\uAC15", "\u5C3A\u5BF8\u4E0E\u4E0B\u6ED1", "\u0E02\u0E19\u0E32\u0E14\u0E41\u0E25\u0E30\u0E01\u0E32\u0E23\u0E15\u0E01"],
  "Golpe del tambor": ["Hit", "Golpe", "Coup", "Kolpea", "\u0423\u0434\u0430\u0440", "\u6253\u6483", "\uD0C0\uACA9", "\u51FB\u6253", "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E15\u0E35"],
  "Fuerza": ["Force", "For\xE7a", "Force", "Indarra", "\u0421\u0438\u043B\u0430", "\u5F37\u3055", "\uC138\uAE30", "\u529B\u5EA6", "\u0E41\u0E23\u0E07"],
  "Roce": ["Scrape", "Ro\xE7ar", "Frottement", "Igurtzia", "\u0428\u043E\u0440\u043E\u0445", "\u64E6\u308C", "\uB9C8\uCC30", "\u6469\u64E6", "\u0E40\u0E2A\u0E35\u0E22\u0E14\u0E2A\u0E35"],
  "Tonos": ["Tones", "Tons", "Tons", "Tonuak", "\u0422\u043E\u043D\u044B", "\u30C8\u30FC\u30F3", "\uD1A4", "\u97F3\u5206", "\u0E42\u0E17\u0E19"],
  "Finos": ["Fine", "Finos", "Fins", "Finak", "\u0422\u043E\u043D\u043A\u0438\u0435", "\u8A73\u7D30", "\uC138\uBD80", "\u7CBE\u7EC6", "\u0E25\u0E30\u0E40\u0E2D\u0E35\u0E22\u0E14"],
  "Pasar el puntero sobre una perilla para ver qu\xE9 hace.": ["Hover over a knob to see what it does.", "Passe o ponteiro sobre um bot\xE3o para ver o que ele faz.", "Survolez un bouton pour voir ce qu\u2019il fait.", "Pasatu erakuslea botoi baten gainetik zer egiten duen ikusteko.", "\u041D\u0430\u0432\u0435\u0434\u0438\u0442\u0435 \u0443\u043A\u0430\u0437\u0430\u0442\u0435\u043B\u044C \u043D\u0430 \u0440\u0443\u0447\u043A\u0443, \u0447\u0442\u043E\u0431\u044B \u0443\u0437\u043D\u0430\u0442\u044C, \u0447\u0442\u043E \u043E\u043D\u0430 \u0434\u0435\u043B\u0430\u0435\u0442.", "\u30CE\u30D6\u306B\u30DD\u30A4\u30F3\u30BF\u3092\u5408\u308F\u305B\u308B\u3068\u8AAC\u660E\u304C\u8868\u793A\u3055\u308C\u307E\u3059\u3002", "\uB178\uBE0C\uC5D0 \uD3EC\uC778\uD130\uB97C \uC62C\uB9AC\uBA74 \uAE30\uB2A5\uC774 \uD45C\uC2DC\uB429\uB2C8\uB2E4.", "\u5C06\u6307\u9488\u60AC\u505C\u5728\u65CB\u94AE\u4E0A\u5373\u53EF\u67E5\u770B\u5176\u4F5C\u7528\u3002", "\u0E27\u0E32\u0E07\u0E40\u0E04\u0E2D\u0E23\u0E4C\u0E40\u0E0B\u0E2D\u0E23\u0E4C\u0E1A\u0E19\u0E1B\u0E38\u0E48\u0E21\u0E2B\u0E21\u0E38\u0E19\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E14\u0E39\u0E27\u0E48\u0E32\u0E17\u0E33\u0E2D\u0E30\u0E44\u0E23"],
  "Probar": ["Try", "Testar", "Essayer", "Probatu", "\u041F\u0440\u043E\u0431\u0430", "\u8A66\u3059", "\uC2DC\uD5D8", "\u8BD5\u542C", "\u0E25\u0E2D\u0E07"],
  "Restaurar este tambor": ["Restore this drum", "Restaurar este tambor", "Restaurer ce tambour", "Danbor hau berrezarri", "\u0412\u0435\u0440\u043D\u0443\u0442\u044C \u044D\u0442\u043E\u0442 \u0431\u0430\u0440\u0430\u0431\u0430\u043D", "\u3053\u306E\u30C9\u30E9\u30E0\u3092\u5143\u306B\u623B\u3059", "\uC774 \uB4DC\uB7FC \uBCF5\uC6D0", "\u6062\u590D\u6B64\u9F13", "\u0E04\u0E37\u0E19\u0E04\u0E48\u0E32\u0E01\u0E25\u0E2D\u0E07\u0E19\u0E35\u0E49"],
  "Restaurar todos": ["Restore all", "Restaurar todos", "Tout restaurer", "Denak berrezarri", "\u0412\u0435\u0440\u043D\u0443\u0442\u044C \u0432\u0441\u0435", "\u3059\u3079\u3066\u5143\u306B\u623B\u3059", "\uBAA8\uB450 \uBCF5\uC6D0", "\u5168\u90E8\u6062\u590D", "\u0E04\u0E37\u0E19\u0E04\u0E48\u0E32\u0E17\u0E31\u0E49\u0E07\u0E2B\u0E21\u0E14"],
  "cambiado": ["changed", "alterado", "modifi\xE9", "aldatua", "\u0438\u0437\u043C\u0435\u043D\u0451\u043D", "\u5909\u66F4\u6E08\u307F", "\uBCC0\uACBD\uB428", "\u5DF2\u66F4\u6539", "\u0E40\u0E1B\u0E25\u0E35\u0E48\u0E22\u0E19\u0E41\u0E25\u0E49\u0E27"],
  "del parche": ["from the head", "do parche", "de la peau", "larruarena", "\u043E\u0442 \u043C\u0435\u043C\u0431\u0440\u0430\u043D\u044B", "\u30D8\u30C3\u30C9\u306E\u307E\u307E", "\uD5E4\uB4DC \uAE30\uBCF8\uAC12", "\u9F13\u76AE\u9ED8\u8BA4", "\u0E15\u0E32\u0E21\u0E2B\u0E19\u0E31\u0E07\u0E01\u0E25\u0E2D\u0E07"],
  "trae roce": ["has scrape", "tem ro\xE7ar", "a du frottement", "igurtzia du", "\u0435\u0441\u0442\u044C \u0448\u043E\u0440\u043E\u0445", "\u64E6\u308C\u3042\u308A", "\uB9C8\uCC30 \uC788\uC74C", "\u6709\u6469\u64E6", "\u0E21\u0E35\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E14\u0E2A\u0E35"],
  "no trae roce": ["has no scrape", "n\xE3o tem ro\xE7ar", "sans frottement", "ez du igurtzirik", "\u043D\u0435\u0442 \u0448\u043E\u0440\u043E\u0445\u0430", "\u64E6\u308C\u306A\u3057", "\uB9C8\uCC30 \uC5C6\uC74C", "\u65E0\u6469\u64E6", "\u0E44\u0E21\u0E48\u0E21\u0E35\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E14\u0E2A\u0E35"],
  "Traen roce": ["With scrape", "T\xEAm ro\xE7ar", "Avec frottement", "Igurtzia dutenak", "\u0421 \u0448\u043E\u0440\u043E\u0445\u043E\u043C", "\u64E6\u308C\u304C\u3042\u308B\u3082\u306E", "\uB9C8\uCC30 \uC788\uB294 \uB4DC\uB7FC", "\u6709\u6469\u64E6\u7684\u9F13", "\u0E01\u0E25\u0E2D\u0E07\u0E17\u0E35\u0E48\u0E21\u0E35\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E14\u0E2A\u0E35"],
  "Un golpe de este tambor, con los par\xE1metros de ahora": ["One hit of this drum, with the current settings", "Um golpe deste tambor, com os par\xE2metros atuais", "Un coup de ce tambour, avec les r\xE9glages actuels", "Danbor honen kolpe bat, oraingo parametroekin", "\u041E\u0434\u0438\u043D \u0443\u0434\u0430\u0440 \u044D\u0442\u043E\u0433\u043E \u0431\u0430\u0440\u0430\u0431\u0430\u043D\u0430 \u0441 \u0442\u0435\u043A\u0443\u0449\u0438\u043C\u0438 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0430\u043C\u0438", "\u3053\u306E\u30C9\u30E9\u30E0\u3092\u4ECA\u306E\u8A2D\u5B9A\u3067\u4E00\u6253", "\uD604\uC7AC \uC124\uC815\uC73C\uB85C \uC774 \uB4DC\uB7FC \uD55C \uBC88 \uD0C0\uACA9", "\u4EE5\u5F53\u524D\u53C2\u6570\u6572\u51FB\u6B64\u9F13\u4E00\u4E0B", "\u0E15\u0E35\u0E01\u0E25\u0E2D\u0E07\u0E19\u0E35\u0E49\u0E2B\u0E19\u0E36\u0E48\u0E07\u0E04\u0E23\u0E31\u0E49\u0E07\u0E14\u0E49\u0E27\u0E22\u0E04\u0E48\u0E32\u0E1B\u0E31\u0E08\u0E08\u0E38\u0E1A\u0E31\u0E19"],
  "Clic en una raya del gr\xE1fico para elegir un tono; arrastrarla la mueve (de lado: la altura; arriba y abajo: el nivel).": ["Click a line in the graph to pick a tone; drag it to move it (sideways: pitch; up and down: level).", "Clique numa linha do gr\xE1fico para escolher um tom; arraste-a para mov\xEA-la (para os lados: altura; para cima e para baixo: n\xEDvel).", "Cliquez sur une raie du graphique pour choisir un ton ; faites-la glisser pour la d\xE9placer (sur le c\xF4t\xE9 : hauteur ; en haut et en bas : niveau).", "Egin klik grafikoko marra batean tonu bat aukeratzeko; arrastatu mugitzeko (alboetara: altuera; gora eta behera: maila).", "\u0429\u0451\u043B\u043A\u043D\u0438\u0442\u0435 \u043F\u043E \u043B\u0438\u043D\u0438\u0438 \u043D\u0430 \u0433\u0440\u0430\u0444\u0438\u043A\u0435, \u0447\u0442\u043E\u0431\u044B \u0432\u044B\u0431\u0440\u0430\u0442\u044C \u0442\u043E\u043D; \u043F\u0435\u0440\u0435\u0442\u0430\u0449\u0438\u0442\u0435 \u0435\u0451 (\u0432\u0431\u043E\u043A \u2014 \u0432\u044B\u0441\u043E\u0442\u0430, \u0432\u0432\u0435\u0440\u0445 \u0438 \u0432\u043D\u0438\u0437 \u2014 \u0443\u0440\u043E\u0432\u0435\u043D\u044C).", "\u30B0\u30E9\u30D5\u306E\u7DDA\u3092\u30AF\u30EA\u30C3\u30AF\u3057\u3066\u30C8\u30FC\u30F3\u3092\u9078\u3073\u3001\u30C9\u30E9\u30C3\u30B0\u3067\u52D5\u304B\u3057\u307E\u3059\uFF08\u5DE6\u53F3\uFF1A\u30D4\u30C3\u30C1\u3001\u4E0A\u4E0B\uFF1A\u30EC\u30D9\u30EB\uFF09\u3002", "\uADF8\uB798\uD504\uC758 \uC120\uC744 \uD074\uB9AD\uD574 \uD1A4\uC744 \uACE0\uB974\uACE0, \uB04C\uC5B4\uC11C \uC6C0\uC9C1\uC785\uB2C8\uB2E4 (\uC88C\uC6B0: \uD53C\uCE58, \uC704\uC544\uB798: \uB808\uBCA8).", "\u70B9\u51FB\u56FE\u4E2D\u7684\u7AD6\u7EBF\u9009\u62E9\u4E00\u4E2A\u97F3\u5206\uFF1B\u62D6\u52A8\u5B83\u5373\u53EF\u79FB\u52A8\uFF08\u5DE6\u53F3\uFF1A\u97F3\u9AD8\uFF1B\u4E0A\u4E0B\uFF1A\u7535\u5E73\uFF09\u3002", "\u0E04\u0E25\u0E34\u0E01\u0E40\u0E2A\u0E49\u0E19\u0E43\u0E19\u0E01\u0E23\u0E32\u0E1F\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E42\u0E17\u0E19 \u0E25\u0E32\u0E01\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E22\u0E49\u0E32\u0E22 (\u0E0B\u0E49\u0E32\u0E22\u0E02\u0E27\u0E32: \u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07 \u0E02\u0E36\u0E49\u0E19\u0E25\u0E07: \u0E23\u0E30\u0E14\u0E31\u0E1A)"],
  "M\xE1s grande: m\xE1s grave y todo m\xE1s lento, como un tambor de otro di\xE1metro.": ["Bigger: lower and everything slower, like a drum of another diameter.", "Maior: mais grave e tudo mais lento, como um tambor de outro di\xE2metro.", "Plus grand : plus grave et tout plus lent, comme un tambour d\u2019un autre diam\xE8tre.", "Handiagoa: baxuagoa eta dena motelago, beste diametro bateko danbor bat bezala.", "\u0411\u043E\u043B\u044C\u0448\u0435 \u2014 \u043D\u0438\u0436\u0435 \u0438 \u0432\u0441\u0451 \u043C\u0435\u0434\u043B\u0435\u043D\u043D\u0435\u0435, \u043A\u0430\u043A \u0431\u0430\u0440\u0430\u0431\u0430\u043D \u0434\u0440\u0443\u0433\u043E\u0433\u043E \u0434\u0438\u0430\u043C\u0435\u0442\u0440\u0430.", "\u5927\u304D\u3044\u307B\u3069\u4F4E\u304F\u3001\u3059\u3079\u3066\u304C\u3086\u3063\u304F\u308A\u306B\u3002\u5225\u306E\u76F4\u5F84\u306E\u30C9\u30E9\u30E0\u306E\u3088\u3046\u306B\u3002", "\uD074\uC218\uB85D \uB0AE\uACE0 \uBAA8\uB4E0 \uAC83\uC774 \uB290\uB824\uC9D1\uB2C8\uB2E4. \uB2E4\uB978 \uC9C0\uB984\uC758 \uB4DC\uB7FC\uCC98\uB7FC.", "\u8D8A\u5927\u8D8A\u4F4E\u6C89\uFF0C\u4E00\u5207\u90FD\u66F4\u6162\uFF0C\u5C31\u50CF\u53E6\u4E00\u79CD\u76F4\u5F84\u7684\u9F13\u3002", "\u0E43\u0E2B\u0E0D\u0E48\u0E02\u0E36\u0E49\u0E19: \u0E40\u0E2A\u0E35\u0E22\u0E07\u0E15\u0E48\u0E33\u0E25\u0E07\u0E41\u0E25\u0E30\u0E17\u0E38\u0E01\u0E2D\u0E22\u0E48\u0E32\u0E07\u0E0A\u0E49\u0E32\u0E25\u0E07 \u0E40\u0E2B\u0E21\u0E37\u0E2D\u0E19\u0E01\u0E25\u0E2D\u0E07\u0E02\u0E19\u0E32\u0E14\u0E2D\u0E37\u0E48\u0E19"],
  "Lo que tarda el golpe en bajar a su nota.": ["How long the hit takes to fall to its note.", "Quanto o golpe demora para descer \xE0 sua nota.", "Le temps que met le coup pour descendre \xE0 sa note.", "Kolpeak bere notara jaisteko behar duen denbora.", "\u0421\u043A\u043E\u043B\u044C\u043A\u043E \u0432\u0440\u0435\u043C\u0435\u043D\u0438 \u0443\u0434\u0430\u0440 \u043E\u043F\u0443\u0441\u043A\u0430\u0435\u0442\u0441\u044F \u043A \u0441\u0432\u043E\u0435\u0439 \u043D\u043E\u0442\u0435.", "\u6253\u6483\u304C\u81EA\u5206\u306E\u97F3\u7A0B\u307E\u3067\u4E0B\u304C\u308B\u306E\u306B\u304B\u304B\u308B\u6642\u9593\u3002", "\uD0C0\uACA9\uC774 \uC81C \uC74C\uC73C\uB85C \uB0B4\uB824\uAC00\uB294 \uB370 \uAC78\uB9AC\uB294 \uC2DC\uAC04.", "\u51FB\u6253\u4E0B\u6ED1\u5230\u672C\u97F3\u6240\u9700\u7684\u65F6\u95F4\u3002", "\u0E40\u0E27\u0E25\u0E32\u0E17\u0E35\u0E48\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E15\u0E35\u0E43\u0E0A\u0E49\u0E43\u0E19\u0E01\u0E32\u0E23\u0E25\u0E14\u0E25\u0E07\u0E2A\u0E39\u0E48\u0E42\u0E19\u0E49\u0E15\u0E02\u0E2D\u0E07\u0E21\u0E31\u0E19"],
  "Los tonos del principio, los del palo contra el cuero.": ["The tones at the start: the stick against the skin.", "Os tons do come\xE7o, os da baqueta contra o couro.", "Les tons du d\xE9but : la baguette contre la peau.", "Hasierako tonuak, makila larruaren kontra.", "\u0422\u043E\u043D\u044B \u0432 \u043D\u0430\u0447\u0430\u043B\u0435 \u2014 \u043F\u0430\u043B\u043E\u0447\u043A\u0430 \u043E \u043A\u043E\u0436\u0443.", "\u6700\u521D\u306E\u30C8\u30FC\u30F3\u3001\u30B9\u30C6\u30A3\u30C3\u30AF\u304C\u76AE\u306B\u5F53\u305F\u308B\u97F3\u3002", "\uC2DC\uC791 \uBD80\uBD84\uC758 \uD1A4, \uCC44\uAC00 \uAC00\uC8FD\uC5D0 \uB2FF\uB294 \uC18C\uB9AC.", "\u5F00\u5934\u7684\u97F3\u5206\uFF1A\u9F13\u69CC\u6253\u5728\u9F13\u76AE\u4E0A\u7684\u58F0\u97F3\u3002", "\u0E42\u0E17\u0E19\u0E15\u0E2D\u0E19\u0E15\u0E49\u0E19 \u0E40\u0E2A\u0E35\u0E22\u0E07\u0E44\u0E21\u0E49\u0E15\u0E35\u0E01\u0E23\u0E30\u0E17\u0E1A\u0E2B\u0E19\u0E31\u0E07"],
  "M\xE1s: el golpe se apaga antes y queda m\xE1s seco.": ["More: the hit dies away sooner and sounds drier.", "Mais: o golpe se apaga antes e fica mais seco.", "Plus : le coup s\u2019\xE9teint plus t\xF4t et sonne plus sec.", "Gehiago: kolpea lehenago itzaltzen da eta lehorrago geratzen da.", "\u0411\u043E\u043B\u044C\u0448\u0435 \u2014 \u0443\u0434\u0430\u0440 \u0437\u0430\u0442\u0443\u0445\u0430\u0435\u0442 \u0440\u0430\u043D\u044C\u0448\u0435 \u0438 \u0437\u0432\u0443\u0447\u0438\u0442 \u0441\u0443\u0448\u0435.", "\u591A\u3044\u307B\u3069\u6253\u6483\u304C\u65E9\u304F\u6D88\u3048\u3001\u4E7E\u3044\u305F\u97F3\u306B\u3002", "\uD074\uC218\uB85D \uD0C0\uACA9\uC774 \uBE68\uB9AC \uC0AC\uB77C\uC9C0\uACE0 \uB354 \uAC74\uC870\uD574\uC9D1\uB2C8\uB2E4.", "\u8D8A\u591A\uFF0C\u51FB\u6253\u6D88\u5931\u5F97\u8D8A\u5FEB\uFF0C\u58F0\u97F3\u66F4\u5E72\u3002", "\u0E21\u0E32\u0E01\u0E02\u0E36\u0E49\u0E19: \u0E40\u0E2A\u0E35\u0E22\u0E07\u0E15\u0E35\u0E2B\u0E32\u0E22\u0E40\u0E23\u0E47\u0E27\u0E02\u0E36\u0E49\u0E19\u0E41\u0E25\u0E30\u0E41\u0E2B\u0E49\u0E07\u0E02\u0E36\u0E49\u0E19"],
  "M\xE1s: el principio sube m\xE1s despacio, m\xE1s blando.": ["More: the start rises more slowly, softer.", "Mais: o come\xE7o sobe mais devagar, mais macio.", "Plus : le d\xE9but monte plus lentement, plus doux.", "Gehiago: hasiera astiroago igotzen da, leunago.", "\u0411\u043E\u043B\u044C\u0448\u0435 \u2014 \u043D\u0430\u0447\u0430\u043B\u043E \u043D\u0430\u0440\u0430\u0441\u0442\u0430\u0435\u0442 \u043C\u0435\u0434\u043B\u0435\u043D\u043D\u0435\u0435, \u043C\u044F\u0433\u0447\u0435.", "\u591A\u3044\u307B\u3069\u7ACB\u3061\u4E0A\u304C\u308A\u304C\u3086\u3063\u304F\u308A\u3001\u67D4\u3089\u304B\u304F\u3002", "\uD074\uC218\uB85D \uC2DC\uC791\uC774 \uCC9C\uCC9C\uD788 \uC62C\uB77C\uAC00 \uB354 \uBD80\uB4DC\uB7FD\uC2B5\uB2C8\uB2E4.", "\u8D8A\u591A\uFF0C\u5F00\u5934\u4E0A\u5347\u8D8A\u6162\uFF0C\u66F4\u67D4\u548C\u3002", "\u0E21\u0E32\u0E01\u0E02\u0E36\u0E49\u0E19: \u0E0A\u0E48\u0E27\u0E07\u0E15\u0E49\u0E19\u0E44\u0E15\u0E48\u0E02\u0E36\u0E49\u0E19\u0E0A\u0E49\u0E32\u0E25\u0E07 \u0E19\u0E38\u0E48\u0E21\u0E02\u0E36\u0E49\u0E19"],
  "Desde qu\xE9 tono cuenta el retumbo (0 = el del parche; los medidos no traen: probar con 1,3).": ["From which tone the ring counts (0 = the head\u2019s own; measured ones have none: try 1.3).", "A partir de qual tom conta a resson\xE2ncia (0 = a do parche; os medidos n\xE3o t\xEAm: testar com 1,3).", "\xC0 partir de quel ton compte la r\xE9sonance (0 = celle de la peau ; les mesur\xE9es n\u2019en ont pas : essayer 1,3).", "Zein tonutatik hasten den durundia (0 = larruarena; neurtuek ez dute: probatu 1,3rekin).", "\u0421 \u043A\u0430\u043A\u043E\u0433\u043E \u0442\u043E\u043D\u0430 \u0441\u0447\u0438\u0442\u0430\u0435\u0442\u0441\u044F \u0433\u0443\u043B (0 = \u043A\u0430\u043A \u0443 \u043C\u0435\u043C\u0431\u0440\u0430\u043D\u044B; \u0443 \u0438\u0437\u043C\u0435\u0440\u0435\u043D\u043D\u044B\u0445 \u0435\u0433\u043E \u043D\u0435\u0442: \u043F\u043E\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 1,3).", "\u3069\u306E\u30C8\u30FC\u30F3\u304B\u3089\u97FF\u304D\u3068\u307F\u306A\u3059\u304B\uFF080\uFF1D\u30D8\u30C3\u30C9\u306E\u307E\u307E\u3002\u6E2C\u5B9A\u3057\u305F\u3082\u306E\u306B\u306F\u306A\u3044\u306E\u3067 1.3 \u3092\u8A66\u3059\uFF09\u3002", "\uC5B4\uB290 \uD1A4\uBD80\uD130 \uC6B8\uB9BC\uC73C\uB85C \uCE60\uC9C0 (0 = \uD5E4\uB4DC \uAE30\uBCF8\uAC12; \uCE21\uC815\uD55C \uAC83\uC5D0\uB294 \uC5C6\uC73C\uB2C8 1.3\uC744 \uC2DC\uD5D8).", "\u4ECE\u54EA\u4E2A\u97F3\u5206\u5F00\u59CB\u7B97\u5171\u9E23\uFF080 = \u9F13\u76AE\u9ED8\u8BA4\uFF1B\u6D4B\u91CF\u7684\u9F13\u6CA1\u6709\uFF1A\u8BD5\u8BD5 1.3\uFF09\u3002", "\u0E19\u0E31\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E01\u0E49\u0E2D\u0E07\u0E15\u0E31\u0E49\u0E07\u0E41\u0E15\u0E48\u0E42\u0E17\u0E19\u0E44\u0E2B\u0E19 (0 = \u0E15\u0E32\u0E21\u0E2B\u0E19\u0E31\u0E07\u0E01\u0E25\u0E2D\u0E07 \u0E01\u0E25\u0E2D\u0E07\u0E17\u0E35\u0E48\u0E27\u0E31\u0E14\u0E21\u0E32\u0E44\u0E21\u0E48\u0E21\u0E35 \u0E25\u0E2D\u0E07 1.3)"],
  "Sube o baja los tonos de arriba del cuerpo, por octava.": ["Raises or lowers the upper body tones, per octave.", "Sobe ou baixa os tons de cima do corpo, por oitava.", "Monte ou baisse les tons aigus du corps, par octave.", "Gorputzaren goiko tonuak igo edo jaisten ditu, zortziko bakoitzeko.", "\u041F\u043E\u0434\u043D\u0438\u043C\u0430\u0435\u0442 \u0438\u043B\u0438 \u043E\u043F\u0443\u0441\u043A\u0430\u0435\u0442 \u0432\u0435\u0440\u0445\u043D\u0438\u0435 \u0442\u043E\u043D\u044B \u043A\u043E\u0440\u043F\u0443\u0441\u0430, \u043D\u0430 \u043E\u043A\u0442\u0430\u0432\u0443.", "\u30DC\u30C7\u30A3\u306E\u4E0A\u306E\u30C8\u30FC\u30F3\u3092\u30AA\u30AF\u30BF\u30FC\u30D6\u3054\u3068\u306B\u4E0A\u3052\u4E0B\u3052\u3002", "\uBC14\uB514\uC758 \uC704\uCABD \uD1A4\uC744 \uC625\uD0C0\uBE0C\uB9C8\uB2E4 \uC62C\uB9AC\uAC70\uB098 \uB0B4\uB9BD\uB2C8\uB2E4.", "\u6309\u516B\u5EA6\u63D0\u5347\u6216\u964D\u4F4E\u7434\u4F53\u7684\u9AD8\u97F3\u5206\u3002", "\u0E40\u0E1E\u0E34\u0E48\u0E21\u0E2B\u0E23\u0E37\u0E2D\u0E25\u0E14\u0E42\u0E17\u0E19\u0E2A\u0E39\u0E07\u0E02\u0E2D\u0E07\u0E1A\u0E2D\u0E14\u0E35\u0E49 \u0E15\u0E48\u0E2D\u0E2D\u0E47\u0E2D\u0E01\u0E40\u0E17\u0E1F"],
  "M\xE1s: los tonos de arriba se apagan antes que los de abajo.": ["More: the upper tones die away before the lower ones.", "Mais: os tons de cima se apagam antes dos de baixo.", "Plus : les tons aigus s\u2019\xE9teignent avant les graves.", "Gehiago: goiko tonuak beheko tonuak baino lehenago itzaltzen dira.", "\u0411\u043E\u043B\u044C\u0448\u0435 \u2014 \u0432\u0435\u0440\u0445\u043D\u0438\u0435 \u0442\u043E\u043D\u044B \u0437\u0430\u0442\u0443\u0445\u0430\u044E\u0442 \u0440\u0430\u043D\u044C\u0448\u0435 \u043D\u0438\u0436\u043D\u0438\u0445.", "\u591A\u3044\u307B\u3069\u4E0A\u306E\u30C8\u30FC\u30F3\u304C\u4E0B\u3088\u308A\u65E9\u304F\u6D88\u3048\u308B\u3002", "\uD074\uC218\uB85D \uC704\uCABD \uD1A4\uC774 \uC544\uB798\uCABD\uBCF4\uB2E4 \uBA3C\uC800 \uC0AC\uB77C\uC9D1\uB2C8\uB2E4.", "\u8D8A\u591A\uFF0C\u9AD8\u97F3\u5206\u6BD4\u4F4E\u97F3\u5206\u6D88\u5931\u5F97\u66F4\u65E9\u3002", "\u0E21\u0E32\u0E01\u0E02\u0E36\u0E49\u0E19: \u0E42\u0E17\u0E19\u0E2A\u0E39\u0E07\u0E2B\u0E32\u0E22\u0E01\u0E48\u0E2D\u0E19\u0E42\u0E17\u0E19\u0E15\u0E48\u0E33"],
  "Cu\xE1nto cambia el sonido con la velocidad: 0 = todos como el 100, 2 = el doble.": ["How much the sound changes with velocity: 0 = all like 100, 2 = twice as much.", "Quanto o som muda com a velocidade: 0 = todos como o 100, 2 = o dobro.", "Combien le son change avec la v\xE9locit\xE9 : 0 = tous comme 100, 2 = le double.", "Soinua abiadurarekin zenbat aldatzen den: 0 = denak 100 bezala, 2 = bikoitza.", "\u041D\u0430\u0441\u043A\u043E\u043B\u044C\u043A\u043E \u0437\u0432\u0443\u043A \u043C\u0435\u043D\u044F\u0435\u0442\u0441\u044F \u043E\u0442 \u0441\u043A\u043E\u0440\u043E\u0441\u0442\u0438: 0 \u2014 \u0432\u0441\u0435 \u043A\u0430\u043A 100, 2 \u2014 \u0432\u0434\u0432\u043E\u0435 \u0441\u0438\u043B\u044C\u043D\u0435\u0435.", "\u30D9\u30ED\u30B7\u30C6\u30A3\u3067\u97F3\u304C\u3069\u308C\u3060\u3051\u5909\u308F\u308B\u304B\uFF1A0\uFF1D\u3059\u3079\u3066 100 \u3068\u540C\u3058\u30012\uFF1D2 \u500D\u3002", "\uBCA8\uB85C\uC2DC\uD2F0\uC5D0 \uB530\uB77C \uC18C\uB9AC\uAC00 \uC5BC\uB9C8\uB098 \uBC14\uB00C\uB294\uC9C0: 0 = \uBAA8\uB450 100\uCC98\uB7FC, 2 = \uB450 \uBC30.", "\u58F0\u97F3\u968F\u529B\u5EA6\u53D8\u5316\u591A\u5C11\uFF1A0 = \u5168\u90E8\u50CF 100\uFF0C2 = \u4E24\u500D\u3002", "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E40\u0E1B\u0E25\u0E35\u0E48\u0E22\u0E19\u0E15\u0E32\u0E21\u0E41\u0E23\u0E07\u0E01\u0E14\u0E21\u0E32\u0E01\u0E41\u0E04\u0E48\u0E44\u0E2B\u0E19: 0 = \u0E17\u0E38\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07\u0E40\u0E2B\u0E21\u0E37\u0E2D\u0E19 100, 2 = \u0E2A\u0E2D\u0E07\u0E40\u0E17\u0E48\u0E32"],
  "Empuja el sonido hasta que se aplasta (suma al del parche).": ["Pushes the sound until it flattens (adds to the head\u2019s own).", "Empurra o som at\xE9 achatar (soma ao do parche).", "Pousse le son jusqu\u2019\xE0 l\u2019\xE9craser (s\u2019ajoute \xE0 celle de la peau).", "Soinua bultzatzen du zapaldu arte (larruarenari gehitzen zaio).", "\u0422\u043E\u043B\u043A\u0430\u0435\u0442 \u0437\u0432\u0443\u043A, \u043F\u043E\u043A\u0430 \u043E\u043D \u043D\u0435 \u0441\u043F\u043B\u044E\u0449\u0438\u0442\u0441\u044F (\u0434\u043E\u0431\u0430\u0432\u043B\u044F\u0435\u0442\u0441\u044F \u043A \u043C\u0435\u043C\u0431\u0440\u0430\u043D\u0435).", "\u97F3\u3092\u62BC\u3057\u8FBC\u3093\u3067\u3064\u3076\u3059\uFF08\u30D8\u30C3\u30C9\u306E\u5024\u306B\u52A0\u7B97\uFF09\u3002", "\uC18C\uB9AC\uB97C \uBC00\uC5B4\uBD99\uC5EC \uB20C\uB9AC\uAC8C \uD569\uB2C8\uB2E4 (\uD5E4\uB4DC \uAC12\uC5D0 \uB354\uD568).", "\u63A8\u52A8\u58F0\u97F3\u76F4\u5230\u88AB\u538B\u6241\uFF08\u53E0\u52A0\u5728\u9F13\u76AE\u7684\u6570\u503C\u4E0A\uFF09\u3002", "\u0E14\u0E31\u0E19\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E08\u0E19\u0E41\u0E1A\u0E19 (\u0E1A\u0E27\u0E01\u0E40\u0E1E\u0E34\u0E48\u0E21\u0E08\u0E32\u0E01\u0E04\u0E48\u0E32\u0E02\u0E2D\u0E07\u0E2B\u0E19\u0E31\u0E07\u0E01\u0E25\u0E2D\u0E07)"],
  "El ruido corto del principio. Solo en los tambores que traen roce.": ["The short noise at the start. Only on drums that have scrape.", "O ru\xEDdo curto do come\xE7o. S\xF3 nos tambores que t\xEAm ro\xE7ar.", "Le bruit court du d\xE9but. Seulement sur les tambours qui ont du frottement.", "Hasierako zarata laburra. Igurtzia duten danborretan bakarrik.", "\u041A\u043E\u0440\u043E\u0442\u043A\u0438\u0439 \u0448\u0443\u043C \u0432 \u043D\u0430\u0447\u0430\u043B\u0435. \u0422\u043E\u043B\u044C\u043A\u043E \u0443 \u0431\u0430\u0440\u0430\u0431\u0430\u043D\u043E\u0432 \u0441 \u0448\u043E\u0440\u043E\u0445\u043E\u043C.", "\u6700\u521D\u306E\u77ED\u3044\u30CE\u30A4\u30BA\u3002\u64E6\u308C\u304C\u3042\u308B\u30C9\u30E9\u30E0\u3060\u3051\u3002", "\uC2DC\uC791 \uBD80\uBD84\uC758 \uC9E7\uC740 \uC7A1\uC74C. \uB9C8\uCC30\uC774 \uC788\uB294 \uB4DC\uB7FC\uC5D0\uB9CC.", "\u5F00\u5934\u7684\u77ED\u566A\u58F0\u3002\u53EA\u5728\u6709\u6469\u64E6\u7684\u9F13\u4E0A\u3002", "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E0B\u0E48\u0E32\u0E2A\u0E31\u0E49\u0E19\u0E46 \u0E15\u0E2D\u0E19\u0E15\u0E49\u0E19 \u0E40\u0E09\u0E1E\u0E32\u0E30\u0E01\u0E25\u0E2D\u0E07\u0E17\u0E35\u0E48\u0E21\u0E35\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E14\u0E2A\u0E35"],
  "M\xE1s: el roce dura menos.": ["More: the scrape is shorter.", "Mais: o ro\xE7ar dura menos.", "Plus : le frottement dure moins.", "Gehiago: igurtziak gutxiago irauten du.", "\u0411\u043E\u043B\u044C\u0448\u0435 \u2014 \u0448\u043E\u0440\u043E\u0445 \u043A\u043E\u0440\u043E\u0447\u0435.", "\u591A\u3044\u307B\u3069\u64E6\u308C\u304C\u77ED\u304F\u3002", "\uD074\uC218\uB85D \uB9C8\uCC30\uC774 \uC9E7\uC544\uC9D1\uB2C8\uB2E4.", "\u8D8A\u591A\uFF0C\u6469\u64E6\u8D8A\u77ED\u3002", "\u0E21\u0E32\u0E01\u0E02\u0E36\u0E49\u0E19: \u0E40\u0E2A\u0E35\u0E22\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E14\u0E2A\u0E35\u0E2A\u0E31\u0E49\u0E19\u0E25\u0E07"],
  "M\xE1s: el roce m\xE1s agudo.": ["More: a higher scrape.", "Mais: o ro\xE7ar mais agudo.", "Plus : un frottement plus aigu.", "Gehiago: igurtzi zorrotzagoa.", "\u0411\u043E\u043B\u044C\u0448\u0435 \u2014 \u0448\u043E\u0440\u043E\u0445 \u0432\u044B\u0448\u0435.", "\u591A\u3044\u307B\u3069\u64E6\u308C\u304C\u9AD8\u304F\u3002", "\uD074\uC218\uB85D \uB9C8\uCC30\uC774 \uB192\uC544\uC9D1\uB2C8\uB2E4.", "\u8D8A\u591A\uFF0C\u6469\u64E6\u8D8A\u9AD8\u3002", "\u0E21\u0E32\u0E01\u0E02\u0E36\u0E49\u0E19: \u0E40\u0E2A\u0E35\u0E22\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E14\u0E2A\u0E35\u0E41\u0E2B\u0E25\u0E21\u0E02\u0E36\u0E49\u0E19"]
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
  const m = /^(Banda|Capa|Ruta|FX) (\d+)(?:: (.+))?$/.exec(String(texto));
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
    const copia2 = Object.assign(Object.create(Object.getPrototypeOf(x)), x);
    if (typeof x.label === "string") copia2.label = tEtiqueta(x.label, cual);
    if (Array.isArray(x.choices)) copia2.choices = x.choices.map((c) => t(String(c), cual));
    sal[id] = copia2;
  }
  return sal;
}
for (let k = 1; k <= 16; k++) TEXTOS[`Paso ${k}`] = TEXTOS.Paso.map((x) => `${x} ${k}`);

// wirwir/tajadas.js
var HOP = 256;
var SEPARACION_S = 0.05;
var PISO_DB = 45;
function energias(canales, fm) {
  const n = canales.length ? canales[0].length : 0;
  const tramos = Math.ceil(n / HOP);
  const db = new Float32Array(tramos);
  let antes = 0;
  for (let k = 0; k < tramos; k++) {
    let suma = 0;
    const z = Math.min(n, (k + 1) * HOP);
    for (let i = k * HOP; i < z; i++) {
      let x = 0;
      for (const c of canales) x += c[i];
      x /= canales.length;
      const d = x - antes;
      antes = x;
      suma += d * d;
    }
    db[k] = 10 * Math.log10(suma / HOP + 1e-12);
  }
  return { db, seg: HOP / fm };
}
function golpes(en, sens = 50) {
  const { db, seg } = en;
  const n = db.length;
  if (!n) return [];
  const s = Math.max(0, Math.min(100, Number(sens)));
  const umbral = 4 + (1 - s / 100) * 14;
  let tope = -Infinity;
  for (const x of db) if (x > tope) tope = x;
  const piso = tope - PISO_DB;
  const L = (k) => k < 0 ? -120 : db[Math.min(n - 1, k)];
  const sube = new Float32Array(n);
  for (let k = 0; k < n; k++) sube[k] = Math.max(0, L(k) - Math.max(L(k - 1), L(k - 2)));
  const sep = Math.max(1, Math.round(SEPARACION_S / seg));
  const out = [];
  let ultimo = -Infinity;
  for (let k = 0; k < n; k++) {
    if (sube[k] < umbral || db[k] < piso) continue;
    if (sube[k] < (k > 0 ? sube[k - 1] : 0) || sube[k] < (k + 1 < n ? sube[k + 1] : 0)) continue;
    if (k - ultimo < sep) continue;
    ultimo = k;
    const k0 = k > 0 && L(k - 1) > L(k - 2) + 3 ? k - 1 : k;
    out.push(Math.max(0, k0 * seg));
  }
  return out;
}
var parejos = (dur, n) => Array.from({ length: Math.max(1, n) }, (_, i) => i * dur / Math.max(1, n));

// wirwir/moldear.js
var W = 536;
var H = 130;
var MESETA = 64;
var X0 = 8;
var HC = 110;
var FRECS = Array.from({ length: 180 }, (_, i) => 20 * Math.pow(1e3, i / 179));
var DB_ARRIBA = 18;
var DB_ABAJO = -36;
var anchoDe = (ms) => 4 + 106 * Math.log10(1 + Math.max(0, ms)) / 4;
var tiempoDe = (ancho) => Math.max(0.5, Math.min(1e4, Math.pow(10, (Math.max(4, ancho) - 4) * 4 / 106) - 1));
var PUNTOS = {
  vol: [{ fijo: 0 }, { t: "vat", l: "val" }, { t: "vdt", l: "vbp" }, { t: "vst", l: "vsl" }, { t: "vrt", fijo: 0, meseta: true }],
  fil: [{ l: "fl0" }, { t: "fat", l: "fal" }, { t: "fdt", l: "fbp" }, { t: "fst", l: "fsl" }, { t: "frt", l: "frl", meseta: true }],
  alt: [{ l: "pl0" }, { t: "pat", l: "pal" }, { t: "pdt", fijo: 0 }, { t: "prt", l: "prl", meseta: true }]
};
var BIPOLAR = { vol: false, fil: true, alt: true };
var ROTULOS = { vat: "A", vdt: "D", vst: "S", vrt: "R", fat: "A", fdt: "D", fst: "S", frt: "R", pat: "A", pdt: "D", prt: "R" };
var FILAS = [
  ["capa", ""],
  ["zp", "Morph"],
  ["f2", "Filtro 2"],
  ["env", ""],
  ["vel", "Intensidad de la nota"],
  ["tec", "Tecla"]
];
function crearMoldeado(nodo, N2, colores) {
  let capa = 1;
  let hoja = "vol";
  const valores = {};
  for (const p of N2.PARAMS) valores[p.id] = p.defecto;
  const controles = {};
  let tomado = -1;
  const caja = el("div", "padding:6px 10px 8px;");
  const dibujo = lienzo(W, H);
  dibujo.c.style.cursor = "grab";
  const cuerpo = el("div", "");
  const curvas = [];
  const nuevaCurva = () => {
    const x = lienzo(W, HC);
    x.c.style.display = "block";
    x.c.style.marginBottom = "6px";
    curvas.push(x);
    return x;
  };
  const curvaHoja = nuevaCurva();
  let vivoCapas = null;
  caja.append(curvaHoja.c, dibujo.c, cuerpo);
  const extras = [];
  const id = (corto) => `c${capa}${corto}`;
  const leer = (corto) => Number(valores[id(corto)]);
  const mandar = (corto, x) => {
    valores[id(corto)] = x;
    void nodo.setParameterValues({ [id(corto)]: { id: id(corto), value: x, normalized: false } });
  };
  const paramDe = (corto) => N2.PARAMS.find((p) => p.id === `c1${corto}`);
  const textoDe = (p, x) => `${numero(x, p.dec !== void 0 ? p.dec : 0)}${p.unidad ? ` ${p.unidad}` : ""}`;
  const control = (p, mapa) => {
    const corto = p.id.slice(2);
    const nombre = t(p.corto || p.nombre.replace(/^Capa \d+: /, ""));
    if (p.tipo === "choice") {
      const c2 = elegidor({
        nombre,
        opciones: p.opciones.map((x) => t(x)),
        alCambiar: (i) => {
          mandar(corto, i);
          pintarCurvas();
        }
      });
      const celda = el("div", `display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0;${p.angosto ? "" : "grid-column:span 2;"}`);
      celda.append(el("div", `color:${v("tinta2")};font-size:11px;white-space:nowrap;`, nombre), c2.el);
      mapa[corto] = { ...c2, poner: (x) => c2.poner(Math.round(x)) };
      return celda;
    }
    const c = perilla({
      nombre,
      min: p.min,
      max: p.max,
      paso: p.paso || 1,
      log: !!p.log,
      porDefecto: p.defecto,
      formato: (x) => textoDe(p, x),
      alCambiar: (x) => {
        mandar(corto, x);
        pintar();
      }
    });
    mapa[corto] = c;
    return c.el;
  };
  const piezas = {};
  const filasSub = {};
  const verFilas = () => {
    if (hoja !== "fil") return;
    if (filasSub.zp) filasSub.zp.style.display = Math.round(leer("ft")) === 4 ? "" : "none";
    const f2 = Math.round(leer("f2t")) !== 0;
    for (const [corto, e] of Object.entries(piezas)) if (corto.startsWith("f2") && corto !== "f2t") e.style.opacity = f2 ? "" : "0.35";
  };
  const armar = () => {
    cuerpo.textContent = "";
    for (const k of Object.keys(piezas)) delete piezas[k];
    for (const k of Object.keys(filasSub)) delete filasSub[k];
    for (const k of Object.keys(controles)) delete controles[k];
    const ps = N2.PARAMS.filter((p) => p.grupo === `c1${hoja}`);
    let lado = null;
    for (const [sub, rotulo] of FILAS) {
      if (hoja === "alt" && sub === "capa") continue;
      if (sub === "vel" || sub === "tec") {
        const deCaja = ps.filter((p) => p.sub === sub);
        if (!deCaja.length) continue;
        if (!lado) {
          lado = el("div", "display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:6px;align-items:stretch;");
          cuerpo.append(lado);
        }
        const caja2 = el("div", `border:1px solid ${v("borde")};border-radius:3px;padding:2px 8px 6px;min-width:0;`);
        caja2.append(el("div", `color:${v("tinta2")};font-size:11px;margin-bottom:2px;`, t(rotulo)));
        const dentro = el("div", "display:flex;align-items:center;gap:6px;");
        const pila = el("div", "flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;");
        for (const p of deCaja) {
          const e = control(p, controles);
          if (p.tipo === "choice") {
            e.style.flexDirection = "row";
            e.style.gap = "4px";
            e.style.gridColumn = "";
            e.firstChild.style.width = "12px";
            pila.append(e);
          } else {
            e.style.flex = "none";
            e.style.width = "64px";
            dentro.append(e);
          }
        }
        dentro.append(pila);
        caja2.append(dentro);
        lado.append(caja2);
        continue;
      }
      const deFila = ps.filter((p) => (p.sub === sub || hoja === "alt" && sub === "env" && p.sub === "capa") && !(hoja === "vol" && sub === "capa"));
      if (!deFila.length) continue;
      const fila = el("div", `border:1px solid ${v("borde")};border-radius:3px;padding:2px 8px 6px;margin-top:6px;`);
      if (rotulo) fila.append(el("div", `color:${v("tinta2")};font-size:11px;margin-bottom:2px;`, t(rotulo)));
      const lugares = deFila.reduce((n, p) => n + (p.tipo === "choice" && !p.angosto ? 2 : 1), 0);
      const grilla = el("div", `display:grid;grid-template-columns:repeat(${Math.max(lugares, 7)},minmax(0,1fr));gap:4px;align-items:start;`);
      for (const p of deFila) {
        const e = control(p, controles);
        piezas[p.id.slice(2)] = e;
        grilla.append(e);
      }
      fila.append(grilla);
      filasSub[sub] = fila;
      cuerpo.append(fila);
    }
    refrescar();
  };
  const refrescar = () => {
    verFilas();
    for (const mapa of [controles, ...extras]) for (const [corto, c] of Object.entries(mapa)) if (!c.agarrada()) c.poner(leer(corto));
    pintar();
  };
  const yDe = (nivel) => {
    const bip = BIPOLAR[hoja];
    const arriba = 10;
    const abajo = H - 14;
    return bip ? arriba + (1 - nivel) / 2 * (abajo - arriba) : abajo - nivel * (abajo - arriba);
  };
  const nivelDe = (y) => {
    const bip = BIPOLAR[hoja];
    const arriba = 10;
    const abajo = H - 14;
    const r = (y - arriba) / (abajo - arriba);
    return Math.max(bip ? -1 : 0, Math.min(1, bip ? 1 - 2 * r : 1 - r));
  };
  const posiciones = () => {
    const out = [];
    let x = X0;
    for (const pt of PUNTOS[hoja]) {
      if (pt.meseta) x += MESETA;
      if (pt.t) x += anchoDe(leer(pt.t));
      const nivel = pt.l ? leer(pt.l) / 100 : pt.fijo;
      out.push({ x, y: yDe(nivel), pt });
    }
    return out;
  };
  const pintar = () => {
    const C = colores();
    const g = dibujo.g;
    g.fillStyle = C.pantalla;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = C.borde;
    g.strokeRect(0.5, 0.5, W - 1, H - 1);
    g.strokeStyle = C.borde;
    g.setLineDash([3, 3]);
    g.beginPath();
    g.moveTo(0, Math.round(yDe(0)) + 0.5);
    g.lineTo(W, Math.round(yDe(0)) + 0.5);
    g.stroke();
    g.setLineDash([]);
    const ps = posiciones();
    const im = PUNTOS[hoja].findIndex((p) => p.meseta);
    if (im > 0) {
      g.fillStyle = C.acento;
      g.globalAlpha = 0.12;
      g.fillRect(ps[im - 1].x, 1, MESETA, H - 2);
      g.globalAlpha = 1;
    }
    g.strokeStyle = C.acento;
    g.lineWidth = 2;
    g.beginPath();
    ps.forEach((q, i) => {
      if (i === 0) g.moveTo(q.x, q.y);
      else {
        if (q.pt.meseta) g.lineTo(ps[i - 1].x + MESETA, ps[i - 1].y);
        g.lineTo(q.x, q.y);
      }
    });
    g.stroke();
    g.lineWidth = 1;
    g.font = "10px system-ui, sans-serif";
    g.textAlign = "center";
    ps.forEach((q, i) => {
      const movible = !!(q.pt.t || q.pt.l);
      g.fillStyle = i === tomado ? C.tinta : movible ? C.fondo : C.borde;
      g.strokeStyle = C.tinta;
      g.beginPath();
      g.arc(q.x, q.y, movible ? 5 : 3, 0, 2 * Math.PI);
      g.fill();
      g.stroke();
      if (q.pt.t) {
        const xa = q.pt.meseta ? ps[i - 1].x + MESETA : ps[i - 1].x;
        g.fillStyle = C.tinta2;
        g.fillText(ROTULOS[q.pt.t] || "", (xa + q.x) / 2, H - 3);
      }
    });
    if (im > 0) {
      g.fillStyle = C.tinta2;
      g.fillText(t("Sostenido"), ps[im - 1].x + MESETA / 2, 12);
    }
    pintarCurvas();
  };
  const svfC = (tipo, fc, fr, f) => {
    if (!tipo) return [1, 0];
    const k = 1 / (0.5 * Math.pow(40, Math.max(0, Math.min(100, fr)) / 100));
    const x = f / Math.max(20, fc);
    const dr = 1 - x * x;
    const di = k * x;
    const den = dr * dr + di * di;
    const nr = tipo === 1 ? 1 : tipo === 2 ? -x * x : 0;
    const ni = tipo === 3 ? x : 0;
    return [(nr * dr + ni * di) / den, (ni * dr - nr * di) / den];
  };
  const respuestaTotal = (ov) => {
    const Lv = (k) => ov && ov[k] !== void 0 ? ov[k] : leer(k);
    const ft = Math.round(leer("ft"));
    const f2t = Math.round(leer("f2t"));
    if (!f2t) return respuesta(void 0, void 0, ov);
    const fc = Lv("fc");
    const fr = Lv("fr");
    const H1 = ft === 4 ? N2.complejoZ(Math.round(leer("zcu")), Lv("zmo") / 100, Lv("ztr") / 100, fc / 2e3, Math.pow(2, (Math.max(0, Math.min(100, fr)) - 10) / 45), 48e3, FRECS) : FRECS.map((f) => svfC(ft, fc, fr, f));
    const b = Math.max(0, Math.min(1, leer("f2b") / 100));
    const ser = leer("f2m") < 0.5;
    return FRECS.map((f, i) => {
      const [ar, ai] = H1[i];
      const [br, bi] = svfC(f2t, Lv("f2c"), leer("f2r"), f);
      let r;
      let m;
      if (ser) {
        const cr = 1 - b + b * br;
        const ci = b * bi;
        r = ar * cr - ai * ci;
        m = ar * ci + ai * cr;
      } else {
        r = (1 - b) * ar + b * br;
        m = (1 - b) * ai + b * bi;
      }
      return 20 * Math.log10(Math.hypot(r, m) + 1e-12);
    });
  };
  const respuesta = (mo, tr, ov) => {
    const Lv = (k2) => ov && ov[k2] !== void 0 ? ov[k2] : leer(k2);
    const ft = Math.round(leer("ft"));
    const fc = Lv("fc");
    const fr = Lv("fr");
    if (ft === 4) {
      const qm = Math.pow(2, (Math.max(0, Math.min(100, fr)) - 10) / 45);
      return N2.respuestaZ(Math.round(leer("zcu")), mo === void 0 ? Lv("zmo") / 100 : mo, tr === void 0 ? Lv("ztr") / 100 : tr, fc / 2e3, qm, 48e3, FRECS);
    }
    const k = 1 / (0.5 * Math.pow(40, Math.max(0, Math.min(100, fr)) / 100));
    return FRECS.map((f) => {
      if (!ft) return 0;
      const x = f / Math.max(20, fc);
      const den = Math.sqrt((1 - x * x) ** 2 + (k * x) ** 2);
      const m = ft === 1 ? 1 / den : ft === 2 ? x * x / den : x / den;
      return 20 * Math.log10(m + 1e-12);
    });
  };
  const xDeF = (f) => Math.log(f / 20) / Math.log(1e3) * (W - 2) + 1;
  const yDeDb = (db) => 6 + (DB_ARRIBA - Math.max(DB_ABAJO, Math.min(DB_ARRIBA, db))) / (DB_ARRIBA - DB_ABAJO) * (HC - 18);
  const trazar = (g, dbs) => {
    g.beginPath();
    dbs.forEach((db, i) => {
      const x = xDeF(FRECS[i]);
      const y = yDeDb(db);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    });
    g.stroke();
  };
  function pintarCurvas() {
    verFilas();
    if (!curvas.some((x) => x.c.isConnected || x === curvaHoja)) return;
    const C = colores();
    const ft = Math.round(leer("ft"));
    const dbs = respuestaTotal();
    const vv = vivoCapas && vivoCapas[capa - 1];
    const dbsVivo = vv ? respuestaTotal({ fc: vv.fc, fr: vv.fr, zmo: vv.mo * 100, ztr: vv.tr * 100, f2c: vv.f2 }) : null;
    const esquinas = ft === 4 ? [[0, 0], [1, 0], [0, 1], [1, 1]].map(([mo, tr]) => respuesta(mo, tr)) : [];
    for (const { g } of curvas) {
      g.fillStyle = C.pantalla;
      g.fillRect(0, 0, W, HC);
      g.strokeStyle = C.borde;
      g.strokeRect(0.5, 0.5, W - 1, HC - 1);
      g.font = "9px system-ui, sans-serif";
      g.fillStyle = C.tinta2;
      g.textAlign = "left";
      for (const [f, r] of [[100, "100"], [1e3, "1k"], [1e4, "10k"]]) {
        const x = Math.round(xDeF(f)) + 0.5;
        g.strokeStyle = C.borde;
        g.beginPath();
        g.moveTo(x, 1);
        g.lineTo(x, HC - 12);
        g.stroke();
        g.fillText(r, x + 2, HC - 3);
      }
      for (const db of [12, 0, -12, -24]) {
        const y = Math.round(yDeDb(db)) + 0.5;
        g.strokeStyle = C.borde;
        g.setLineDash(db === 0 ? [] : [2, 3]);
        g.beginPath();
        g.moveTo(1, y);
        g.lineTo(W - 1, y);
        g.stroke();
        g.setLineDash([]);
        g.fillText(db > 0 ? `+${db}` : db < 0 ? `\u2212${-db}` : "0 dB", 3, y - 2);
      }
      g.strokeStyle = C.tinta2;
      g.globalAlpha = 0.35;
      for (const e of esquinas) trazar(g, e);
      g.globalAlpha = 1;
      g.strokeStyle = C.acento;
      g.lineWidth = 2;
      trazar(g, dbs);
      g.lineWidth = 1;
      if (dbsVivo) {
        g.strokeStyle = C.tinta;
        g.lineWidth = 1.5;
        trazar(g, dbsVivo);
        g.lineWidth = 1;
      }
      g.fillStyle = C.acento;
      g.globalAlpha = 0.12;
      g.beginPath();
      g.moveTo(xDeF(FRECS[0]), HC - 1);
      dbs.forEach((db, i) => g.lineTo(xDeF(FRECS[i]), yDeDb(db)));
      g.lineTo(xDeF(FRECS[FRECS.length - 1]), HC - 1);
      g.closePath();
      g.fill();
      g.globalAlpha = 1;
      g.fillStyle = C.tinta;
      g.textAlign = "right";
      g.font = "10px system-ui, sans-serif";
      const nombre = t(N2.TIPOS_FILTRO[ft] || "");
      const f2t = Math.round(leer("f2t"));
      const n2 = f2t ? ` + ${t(N2.TIPOS_FILTRO[f2t])} (${t(leer("f2m") < 0.5 ? "Serie" : "Paralelo")})` : "";
      g.fillText((ft === 4 ? `${nombre} \xB7 ${t(N2.CUBOS[Math.round(leer("zcu"))] || "")}` : nombre) + n2, W - 6, 13);
    }
  }
  const local = (ev) => {
    const r = dibujo.c.getBoundingClientRect();
    return { x: (ev.clientX - r.left) * W / r.width, y: (ev.clientY - r.top) * H / r.height };
  };
  dibujo.c.addEventListener("pointerdown", (ev) => {
    const { x, y } = local(ev);
    const ps = posiciones();
    let mejor = -1;
    let dist = 12;
    ps.forEach((q, i) => {
      if (!q.pt.t && !q.pt.l) return;
      const d = Math.hypot(q.x - x, q.y - y);
      if (d < dist) {
        dist = d;
        mejor = i;
      }
    });
    if (mejor < 0) return;
    tomado = mejor;
    dibujo.c.style.cursor = "grabbing";
    try {
      dibujo.c.setPointerCapture(ev.pointerId);
    } catch (e) {
    }
    pintar();
  });
  dibujo.c.addEventListener("pointermove", (ev) => {
    if (tomado < 0) return;
    const { x, y } = local(ev);
    const ps = posiciones();
    const q = ps[tomado];
    if (q.pt.t) {
      const antes = tomado > 0 ? ps[tomado - 1].x + (q.pt.meseta ? MESETA : 0) : X0;
      const ms = tiempoDe(x - antes);
      const p = paramDe(q.pt.t);
      mandar(q.pt.t, Math.max(p.min, Math.min(p.max, Math.round(ms * 10) / 10)));
    }
    if (q.pt.l) mandar(q.pt.l, Math.round(nivelDe(y) * 100));
    refrescar();
  });
  const soltarPunto = () => {
    if (tomado < 0) return;
    tomado = -1;
    dibujo.c.style.cursor = "grab";
    pintar();
  };
  dibujo.c.addEventListener("pointerup", soltarPunto);
  dibujo.c.addEventListener("pointercancel", soltarPunto);
  const ponerHoja = (h) => {
    hoja = h;
    curvaHoja.c.style.display = h === "fil" ? "block" : "none";
    armar();
  };
  ponerHoja("vol");
  return {
    el: caja,
    // La capa elegida arriba (1…3).
    ponerCapa(k) {
      if (k === capa) return;
      capa = k;
      refrescar();
    },
    // 'vol' | 'fil' | 'alt'
    ponerHoja,
    // Controles de la capa elegida para otra carpeta: una fila con estos parámetros (cortos).
    // `llenar`: que los controles se repartan todo el ancho (si no, van en una grilla de siete lugares)
    crearGrupo(cortos, llenar) {
      const mapa = {};
      const ps = cortos.map(paramDe).filter(Boolean);
      const lugares = ps.reduce((n, p) => n + (p.tipo === "choice" && !p.angosto ? 2 : 1), 0);
      const grilla = el("div", `display:grid;grid-template-columns:repeat(${llenar ? lugares : Math.max(lugares, 7)},minmax(0,1fr));gap:4px;align-items:start;`);
      for (const p of ps) grilla.append(control(p, mapa));
      extras.push(mapa);
      for (const [corto, c] of Object.entries(mapa)) c.poner(leer(corto));
      return grilla;
    },
    // Lo que el plugin dice ahora (cada medio segundo): no pisa lo que se está tocando.
    ponerValores(vals) {
      for (const p of N2.PARAMS) if (vals[p.id] && vals[p.id].value !== void 0 && !(tomado >= 0 && p.id.startsWith(`c${capa}`))) valores[p.id] = Number(vals[p.id].value);
      if (tomado < 0) refrescar();
    },
    pintar,
    // Lo que suena en vivo (por capa): la curva lo dibuja encima, en el color de la tinta.
    ponerVivo(v2) {
      vivoCapas = v2 || null;
      pintarCurvas();
    },
    // La curva del filtro de la capa elegida, para otra carpeta (Fácil).
    crearCurva() {
      const x = nuevaCurva();
      pintarCurvas();
      return x.c;
    },
    iniciar() {
      refrescar();
    }
  };
}

// wirwir/presets.js
var FORMATO = "pz-wirwir-preset";
var FORMATOS_ANTES = ["pz-sampler-preset", "pz-wirwirun-preset"];
var FORMATO_ONDA = "pz-wirwir-onda";
var FORMATOS_ONDA_ANTES = ["pz-sampler-onda", "pz-wirwirun-onda"];
var EN_CAJA_ONDA = "onda:";
var TODO = (capas) => ({ zonas: [{ baja: 0, alta: 127, raiz: 60, capas }] });
var osc = (forma, mas = {}) => ({ osc: { forma, ancho: 50 }, ...mas });
var SENO = 0;
var ARM = (f, n = 32) => Array.from({ length: n }, (_, k) => Math.round(f(k + 1) * 1e3) / 1e3);
var SIERRA = 2;
var CUADRADA = 3;
var SALAMANDER = (carpeta) => {
  const NOMBRE = { 0: "c", 3: "ds", 6: "fs", 9: "a" };
  const zonas = [];
  const muestras = {};
  for (let m = 21; m <= 108; m += 3) {
    const n = `${NOMBRE[m % 12]}${Math.floor(m / 12) - 1}`;
    muestras[`${carpeta}-${n}`] = `${carpeta}/${n}.flac`;
    zonas.push({ baja: m === 21 ? 0 : m - 1, alta: m === 108 ? 127 : m + 1, raiz: m, capas: [{ m: `${carpeta}-${n}`, ini: 0, loop: false }] });
  }
  return { inst: { zonas }, muestras };
};
var PIANO12 = SALAMANDER("piano12");
var PIANO = SALAMANDER("piano");
var VCSL = (carpeta, notas, bajar = 0) => {
  const zonas = [];
  const muestras = {};
  notas.forEach(([m0, archivo, cents, lIni, lFin, fin], k) => {
    const m = m0 + bajar;
    const id = `${carpeta}-${archivo}`;
    muestras[id] = `${carpeta}/${archivo}.flac`;
    const ant = k > 0 ? notas[k - 1][0] + bajar : null;
    const sig = k + 1 < notas.length ? notas[k + 1][0] + bajar : null;
    zonas.push({
      baja: ant === null ? 0 : Math.floor((ant + m) / 2) + 1,
      alta: sig === null ? 127 : Math.floor((m + sig) / 2),
      raiz: m,
      capas: [{ m: id, ini: 0, loop: false, afinar: Math.abs(cents) > 3 ? -cents / 100 : 0, ...lIni === void 0 ? {} : { lIni, lFin, fin, loop: true } }]
    });
  });
  return { inst: { zonas }, muestras };
};
var MARIMBA = VCSL("marimba", [[29, "f1", 22], [36, "c2", 15], [43, "g2", 5], [47, "b2", -4], [53, "f3", -5], [60, "c4", 3], [67, "g4", -1], [71, "b4", 2], [77, "f5", -3], [84, "c6", 1]]);
var VIBRAFONO = VCSL("vibrafono", [[41, "f2", -8], [45, "a2", 34], [48, "c3", -14], [52, "e3", -2], [55, "g3", -3], [59, "b3", 0], [62, "d4", -1], [65, "f4", 0], [69, "a4", -1], [72, "c5", -1], [76, "e5", 1]]);
var XILOFONO = VCSL("xilofono", [[67, "g4", -6], [72, "c5", 12], [79, "g5", 14], [84, "c6", 14], [91, "g6", 16], [96, "c7", 16], [103, "g7", 20], [108, "c8", 16]], 12);
var GLOCKENSPIEL = VCSL("glockenspiel", [[79, "g5", 8], [84, "c6", 12], [91, "g6", 12], [96, "c7", 16], [103, "g7", 16], [108, "c8", 24]], 24);
var CLAVECIN = VCSL("clavecin", [[18, "fs0", 2], [20, "gs0", 3], [22, "as0", 0], [24, "c1", -8], [26, "d1", -1], [28, "e1", 1], [30, "fs1", 4], [32, "gs1", 2], [34, "as1", 4], [36, "c2", 4], [38, "d2", 7], [40, "e2", 5], [42, "fs2", 5], [44, "gs2", 1], [46, "as2", 1], [48, "c3", 2], [50, "d3", 6], [52, "e3", 8], [54, "fs3", 5], [56, "gs3", 5], [58, "as3", 3], [60, "c4", 3], [62, "d4", 5], [64, "e4", 5], [66, "fs4", 8], [68, "gs4", 9], [70, "as4", 6], [72, "c5", -1], [74, "d5", 8], [76, "e5", 16], [78, "fs5", 6], [80, "gs5", 4], [82, "as5", 5], [84, "c6", 7], [86, "d6", 8], [88, "e6", 3], [90, "fs6", -4], [92, "gs6", 6], [94, "as6", 6], [96, "c7", -4]]);
var ARPA = VCSL("arpa", [[35, "b1", -12], [38, "d2", -10], [41, "f2", -6], [45, "a2", 2], [48, "c3", 0], [52, "e3", 0], [55, "g3", -1], [59, "b3", -3], [62, "d4", -8], [65, "f4", -3], [69, "a4", -13], [72, "c5", -7], [76, "e5", -12], [79, "g5", -8], [83, "b5", -5], [86, "d6", -5], [89, "f6", -5], [93, "a6", -17], [95, "b6", -10]]);
var ORGANO = VCSL("organo", [
  [24, "c1", 0, 1.978, 10.3139, 12.0939],
  [27, "ds1", 0, 1.992, 10.0962, 11.7962],
  [30, "fs1", 0, 1.9709, 10.2647, 12.0047],
  [33, "a1", 0, 1.9541, 10.2006, 11.7306],
  [36, "c2", 0, 2.0349, 10.0616, 11.7516],
  [39, "ds2", 0, 1.963, 10.0777, 11.7377],
  [42, "fs2", 0, 1.9579, 10.1682, 11.7482],
  [45, "a2", 0, 1.9645, 10.0107, 11.6307],
  [48, "c3", 0, 2.0479, 10.0795, 11.7095],
  [51, "ds3", 0, 2.0299, 10.0237, 11.6137],
  [54, "fs3", 0, 1.9529, 10.1062, 11.4962],
  [57, "a3", 0, 2.0457, 10.2696, 11.7396],
  [60, "c4", 0, 1.9515, 10.2443, 11.6343],
  [63, "ds4", 0, 1.9776, 10.126, 11.616],
  [66, "fs4", 0, 1.951, 9.996, 11.496],
  [69, "a4", 0, 2.0491, 10.2727, 11.6227],
  [72, "c5", 0, 1.9508, 10.0627, 11.5027],
  [75, "ds5", 0, 2.0497, 9.9804, 11.3204],
  [78, "fs5", 0, 1.9794, 10.1617, 11.3817],
  [81, "a5", 0, 1.9504, 10.3219, 11.3519],
  [84, "c6", 0, 1.9501, 10.1041, 11.2641]
]);
var FLAUTA = VCSL("flauta", [
  [60, "c4", 0, 1.4882, 9.7037, 9.9337],
  [64, "e4", 0, 1.4501, 10.1322, 10.7222],
  [69, "a4", 0, 1.5494, 9.032, 10.152],
  [72, "c5", 0, 1.5274, 9.1701, 10.0401],
  [76, "e5", 0, 1.5369, 8.8908, 9.5508],
  [81, "a5", 0, 1.5469, 12.3992, 12.8492],
  [84, "c6", 0, 1.45, 8.5089, 9.1789],
  [88, "e6", 0, 1.4509, 6.9049, 7.3349],
  [93, "a6", 0, 1.4503, 10.0256, 10.5656],
  [96, "c7", 0, 1.5496, 5.1464, 5.7264]
]);
var CLARINETE = VCSL("clarinete", [
  [50, "d3", 0, 1.5435, 7.534, 9.454],
  [53, "f3", 0, 1.5427, 8.6975, 9.8675],
  [58, "as3", 0, 1.4518, 9.7801, 10.6701],
  [62, "d4", 0, 1.5427, 9.7132, 10.2532],
  [65, "f4", 0, 1.548, 10.3257, 11.3657],
  [70, "as4", 0, 1.549, 9.2946, 9.8346],
  [74, "d5", 0, 1.5485, 9.5679, 11.2179],
  [77, "f5", 0, 1.5188, 10.5693, 11.8993],
  [82, "as5", 0, 1.5499, 9.2443, 10.2143],
  [86, "d6", 0, 1.4699, 9.2084, 9.5784]
]);
var OBOE = VCSL("oboe", [
  [58, "as3", 0, 1.5383, 12.3767, 13.4567],
  [62, "d4", 0, 1.5499, 11.9572, 12.5672],
  [65, "f4", 0, 1.4518, 8.9847, 9.6947],
  [70, "as4", 0, 1.5485, 7.7436, 10.1436],
  [74, "d5", 0, 1.5492, 8.9778, 9.6178],
  [77, "f5", 0, 1.5336, 7.6864, 8.2164],
  [82, "as5", 0, 1.451, 8.08, 8.76],
  [86, "d6", 0, 1.5409, 8.6987, 9.3187],
  [89, "f6", 0, 1.5498, 9.13, 9.76]
]);
var TROMBON = VCSL("trombon", [
  [34, "as1", 0, 1.4976, 3.0765, 4.1265],
  [37, "cs2", 0, 1.5462, 3.6675, 4.2575],
  [39, "ds2", 0, 1.5426, 5.2071, 6.2571],
  [41, "f2", 0, 1.541, 6.6502, 7.8802],
  [46, "as2", 0, 1.5449, 8.976, 9.336],
  [50, "d3", 0, 1.5483, 8.8015, 9.1515],
  [53, "f3", 0, 1.4934, 8.5031, 9.2631],
  [60, "c4", 0, 1.5488, 8.0159, 8.4359],
  [63, "ds4", 0, 1.4598, 11.8384, 13.0284],
  [65, "f4", 0, 1.5469, 10.0974, 11.0974]
]);
var SAXO = VCSL("saxo", [
  [46, "as2", 0, 1.4646, 7.36, 7.91],
  [48, "c3", 0, 1.4724, 7.6025, 8.1725],
  [52, "e3", 0, 1.54, 8.2193, 8.8593],
  [56, "gs3", 0, 1.4521, 6.1007, 6.6707],
  [60, "c4", 0, 1.5474, 6.73, 7.35],
  [64, "e4", 0, 1.5464, 6.9, 7.41],
  [68, "gs4", 0, 1.5194, 6.4515, 7.0115],
  [72, "c5", 0, 1.5485, 7.8178, 8.5078],
  [76, "e5", 0, 1.5498, 8.0483, 8.5583],
  [80, "gs5", 0, 1.4832, 5.1633, 5.6033],
  [84, "c6", 0, 1.5216, 6.3537, 6.7537],
  [88, "e6", 0, 1.4953, 5.0563, 5.6263]
]);
var DULCE = VCSL("dulce", [
  [65, "f4", 0, 1.451, 16.6263, 16.8863],
  [68, "gs4", 0, 1.452, 12.5442, 12.8142],
  [70, "as4", 0, 1.4946, 15.2937, 15.6137],
  [72, "c5", 0, 1.4725, 7.8094, 8.1294],
  [74, "d5", 0, 1.5375, 8.8431, 9.1131],
  [76, "e5", 0, 1.5486, 11.7083, 12.0183],
  [78, "fs5", 0, 1.5494, 15.8602, 16.2202],
  [80, "gs5", 0, 1.4546, 12.073, 12.413],
  [82, "as5", 0, 1.4936, 11.5173, 11.8473],
  [84, "c6", 0, 1.488, 12.8587, 13.1587],
  [86, "d6", 0, 1.5488, 11.846, 12.186],
  [88, "e6", 0, 1.55, 12.0751, 12.4751]
]);
var TUBA = VCSL("tuba", [
  [34, "as1", 0, 1.4648, 6.63, 7.32],
  [39, "ds2", 0, 1.455, 5.4662, 6.1162],
  [41, "f2", 0, 1.4596, 3.4257, 6.3057],
  [46, "as2", 0, 1.5458, 6.8047, 7.6147],
  [50, "d3", 0, 1.5461, 10.9502, 11.7602],
  [53, "f3", 0, 1.5443, 10.61, 11.27],
  [58, "as3", 0, 1.5476, 8.6719, 9.4419],
  [62, "d4", 0, 1.5154, 8.59, 9.21]
]);
var PICCOLO = VCSL("piccolo", [
  [79, "g5", 0, 1.5339, 6.4788, 7.3388],
  [84, "c6", 0, 1.5077, 7.471, 8.341],
  [91, "g6", 0, 1.5178, 7.5448, 8.4048],
  [96, "c7", 0, 1.4948, 11.5539, 12.4739],
  [103, "g7", 0, 1.4718, 7.1315, 8.0215]
]);
var SAXELLO = VCSL("saxello", [
  [58, "as3", 0, 1.4562, 4.41, 4.86],
  [62, "d4", 0, 1.4738, 4.16, 4.88],
  [66, "fs4", 0, 1.5476, 5.5, 6],
  [70, "as4", 0, 1.4526, 4.19, 4.62],
  [74, "d5", 0, 1.4508, 4.1891, 4.7591],
  [78, "fs5", 0, 1.5493, 3.98, 4.41],
  [82, "as5", 0, 1.5309, 4.8, 5.36],
  [88, "e6", 0, 1.5499, 4.8739, 5.6039]
]);
var OCARINA = VCSL("ocarina", [
  [69, "a4", 0, 2.2308, 5.92, 6.53],
  [71, "b4", 0, 1.4887, 5.14, 5.73],
  [73, "cs5", 0, 1.5086, 5.87, 6.53],
  [74, "d5", 0, 1.6458, 5.54, 6.31],
  [76, "e5", 0, 1.5488, 5.6183, 6.4683],
  [78, "fs5", 0, 1.459, 5.8196, 6.5196],
  [80, "gs5", 0, 4.6227, 6.0363, 6.8863],
  [82, "as5", 0, 4.8431, 6.03, 6.88],
  [84, "c6", 0, 4.4908, 5.61, 6.26],
  [85, "cs6", 0, 4.1389, 4.8293, 5.7193]
]);
var OCACHICA = VCSL("ocachica", [
  [82, "as5", 0, 1.5498, 10.9481, 11.0481],
  [84, "c6", 0, 8.6307, 10.3997, 10.5097],
  [86, "d6", 0, 1.5417, 12.5466, 12.6166],
  [91, "g6", 0, 1.4501, 18.5744, 18.6444],
  [93, "a6", 0, 11.2459, 17.2178, 17.2778],
  [95, "b6", 0, 13.4896, 17.8779, 17.9379]
]);
var SOPRANO = VCSL("soprano", [
  [72, "c5", 0, 1.4508, 10.0322, 10.3322],
  [76, "e5", 0, 1.5491, 13.1481, 13.5181],
  [80, "gs5", 0, 1.5495, 8.6294, 8.9494],
  [84, "c6", 0, 1.489, 10.1828, 10.5528],
  [88, "e6", 0, 3.4054, 13.9708, 14.2808],
  [91, "g6", 0, 1.4733, 12.0652, 12.8352],
  [94, "as6", 0, 9.1745, 10.396, 10.706],
  [96, "c7", 0, 5.8035, 9.7978, 10.2578]
]);
var TENOR = VCSL("tenor", [
  [60, "c4", 0, 1.5468, 7.0884, 7.3984],
  [64, "e4", 0, 1.5489, 8.8078, 9.1378],
  [68, "gs4", 0, 1.5492, 7.4351, 7.6451],
  [72, "c5", 0, 1.5388, 7.6648, 7.8548],
  [76, "e5", 0, 1.4505, 7.7311, 8.1511],
  [80, "gs5", 0, 1.4613, 7.6554, 8.0554],
  [84, "c6", 0, 1.5499, 6.0628, 6.4328]
]);
var BAJO = VCSL("bajo", [
  [54, "fs3", 0, 1.5292, 4.0083, 4.3183],
  [58, "as3", 0, 1.4512, 5.3881, 5.6581],
  [62, "d4", 0, 1.4718, 7.7025, 8.1025],
  [66, "fs4", 0, 1.4522, 6.8277, 7.4077],
  [70, "as4", 0, 1.4504, 6.309, 6.739],
  [74, "d5", 0, 1.5472, 5.2541, 5.5541]
]);
var VERTICAL = VCSL("vertical", [[24, "c1", -6], [31, "g1", -11], [36, "c2", -6], [43, "g2", 3], [48, "c3", 5], [55, "g3", 6], [60, "c4", 1], [67, "g4", 9], [72, "c5", -2], [79, "g5", 2], [84, "c6", 4], [91, "g6", 2], [96, "c7", 12], [103, "g7", -6]]);
var CHIMES = VCSL("chimes", [[48, "c3", 30], [50, "d3", 19], [56, "gs3", -5], [58, "as3", 2], [60, "c4", 0], [62, "d4", 5], [64, "e4", 4], [66, "fs4", 6], [68, "gs4", 2], [69, "a4", 12], [76, "e5", 8], [78, "fs5", 30], [82, "as5", 26]]);
var MBIRA = VCSL("mbira", [[58, "as3", 54], [61, "cs4", -43], [63, "ds4", 42], [65, "f4", 54], [67, "g4", 11], [75, "ds5", 10], [77, "f5", 50], [83, "b5", -44], [90, "fs6", -24], [92, "gs6", 8]]);
var DANTRANH = VCSL("dantranh", [[37, "cs2", 23], [42, "fs2", 9], [44, "gs2", 15], [49, "cs3", 44], [51, "ds3", 7], [54, "fs3", -11], [56, "gs3", -3], [59, "b3", 10], [61, "cs4", -2], [63, "ds4", 10], [66, "fs4", 8], [68, "gs4", 11], [71, "b4", 4]], 12);
var ARPAFOLK = VCSL("arpafolk", [[24, "c1", 10], [26, "d1", 4], [28, "e1", 13], [30, "fs1", -1], [32, "gs1", 1], [34, "as1", 2], [36, "c2", 1], [38, "d2", 1], [40, "e2", 4], [42, "fs2", 2], [44, "gs2", 2], [46, "as2", 2], [48, "c3", 2], [50, "d3", 2], [52, "e3", 5], [54, "fs3", 4], [56, "gs3", 10], [58, "as3", 13], [60, "c4", 2], [62, "d4", 12], [64, "e4", -6], [66, "fs4", -1], [68, "gs4", 5], [72, "c5", -32], [74, "d5", 16], [76, "e5", 10], [78, "fs5", 0]], 12);
var STRUMSTICK = VCSL("strumstick", [[42, "fs2", 2], [43, "g2", 2], [45, "a2", 7], [47, "b2", 0], [49, "cs3", 6], [50, "d3", 9], [52, "e3", 0], [54, "fs3", -1], [55, "g3", 5], [57, "a3", 3], [59, "b3", 6], [61, "cs4", 4], [62, "d4", 5], [64, "e4", 3], [66, "fs4", 3], [69, "a4", 0]], 12);
var VIOLINPIZZ = VCSL("violinpizz", [[55, "g3", -12], [57, "a3", 3], [60, "c4", -23], [64, "e4", -11], [67, "g4", -17], [69, "a4", -6], [76, "e5", 6], [79, "g5", -2], [81, "a5", -20], [88, "e6", 14], [93, "a6", -2]]);
var VIOLAPIZZ = VCSL("violapizz", [[36, "c2", 5], [40, "e2", 4], [47, "b2", -23], [50, "d3", 19], [60, "c4", -4], [64, "e4", -9], [67, "g4", -9]], 12);
var COPAS = VCSL("copas", [[75, "ds5", 25, 1.5489, 25.2385, 25.2685], [78, "fs5", -12, 1.5495, 15.6263, 15.6563], [82, "as5", 56, 1.4983, 17.47, 17.5], [86, "d6", 7, 1.5165, 11.3, 11.42]]);
var DIGITAL1 = [
  0.055,
  0.17,
  1,
  0.686,
  0.113,
  0.016,
  0.104,
  0.137,
  0.044,
  0.345,
  0.161,
  0.049,
  0.049,
  0.03,
  0.088,
  0.073,
  0.192,
  0.061,
  0.024,
  0.054,
  0.016,
  0.057,
  0.075,
  0.117,
  0.037,
  0.01,
  0.047,
  0.026,
  0.03,
  0.071,
  0.069,
  0.029,
  0.022,
  0.034,
  0.029,
  0.011,
  0.06,
  0.04,
  0.026,
  0.029,
  0.021,
  0.029,
  5e-3,
  0.048,
  0.026,
  0.019,
  0.032,
  8e-3,
  0.024,
  0.016,
  0.033,
  0.024,
  0.012,
  0.03,
  0,
  0.017,
  0.021,
  0.02,
  0.023,
  0.012,
  0.024,
  0.012,
  8e-3,
  0.021
];
var SAXO90 = [
  {
    baja: 24,
    capa: 3,
    gan: 0.7,
    arm: [
      0.379,
      0.346,
      0.286,
      0.487,
      0.877,
      1,
      0.601,
      0.385,
      0.136,
      0.081,
      0.143,
      0.25,
      0.202,
      0.224,
      0.188,
      0.222,
      0.176,
      0.144,
      0.122,
      0.071,
      0.09,
      0.138,
      0.172,
      0.175,
      0.149,
      0.173,
      0.133,
      0.138,
      0.114,
      0.089,
      0.023,
      5e-3,
      0.056,
      0.082,
      0.057,
      0.1,
      0.093,
      0.049,
      0.046,
      0.05,
      0.018,
      0.037,
      0.043,
      0.024,
      0.016,
      0.028,
      0.012,
      9e-3,
      0.01,
      0.015,
      0.022,
      0.024,
      0.027,
      0.028,
      0.026,
      0.025,
      0.02,
      0.019,
      0.017,
      0.021,
      0.014,
      8e-3,
      0.015,
      6e-3
    ]
  },
  {
    baja: 46,
    capa: 2,
    gan: -0.1,
    arm: [
      0.224,
      0.241,
      0.201,
      0.4,
      1,
      0.412,
      0.178,
      0.11,
      0.139,
      0.227,
      0.171,
      0.185,
      0.143,
      0.119,
      0.112,
      0.118,
      0.058,
      0.068,
      0.11,
      0.124,
      0.141,
      0.129,
      0.133,
      0.151,
      0.117,
      0.105,
      0.058,
      0.027,
      6e-3,
      6e-3,
      0.029,
      0.025,
      0.013,
      0.036,
      0.014,
      0.028,
      0.028,
      0.016,
      0.024,
      9e-3,
      9e-3,
      6e-3,
      6e-3,
      7e-3,
      8e-3,
      6e-3,
      5e-3,
      0,
      0,
      0,
      0.011,
      8e-3,
      6e-3,
      7e-3,
      8e-3,
      7e-3,
      0.01,
      4e-3,
      5e-3,
      8e-3,
      0.013,
      0.012,
      8e-3,
      7e-3
    ]
  },
  {
    baja: 49,
    capa: 2,
    gan: 0.4,
    arm: [
      0.387,
      0.355,
      0.813,
      1,
      0.207,
      0.555,
      0.14,
      0.259,
      0.327,
      0.384,
      0.199,
      0.216,
      0.176,
      0.194,
      0.126,
      0.217,
      0.292,
      0.239,
      0.262,
      0.241,
      0.217,
      0.111,
      0.038,
      0.087,
      0.049,
      0.155,
      0.122,
      0.111,
      0.08,
      0.077,
      0.1,
      0.081,
      0.098,
      0.043,
      0.042,
      0.014,
      7e-3,
      0.018,
      0.029,
      0.034,
      0.029,
      0.026,
      0.012,
      6e-3,
      7e-3,
      0,
      8e-3,
      0.028,
      0.016,
      0.024,
      0.019,
      0.01,
      7e-3,
      0.01,
      0.011,
      0.012,
      0.015,
      0.013,
      0.01,
      0.011,
      6e-3,
      5e-3,
      0,
      9e-3
    ]
  },
  {
    baja: 52,
    capa: 2,
    gan: 1.3,
    arm: [
      0.802,
      0.701,
      0.351,
      1,
      0.577,
      0.568,
      0.863,
      0.642,
      0.657,
      0.509,
      0.523,
      0.508,
      0.535,
      0.784,
      0.778,
      0.734,
      0.762,
      0.339,
      0.012,
      0.326,
      0.248,
      0.459,
      0.243,
      0.213,
      0.074,
      0.102,
      0.038,
      0.162,
      0.027,
      0.087,
      0.06,
      0.038,
      0.025,
      0.02,
      0,
      0.024,
      0.02,
      0.052,
      0.035,
      0.044,
      0.05,
      0.062,
      0.04,
      0.018,
      0.013,
      0.024,
      0.021,
      0.017,
      0.018,
      0.016,
      0.015,
      0.014,
      0.011,
      0.01,
      0.015,
      0.017,
      0.016,
      0.012,
      7e-3,
      0,
      6e-3,
      8e-3,
      0.012,
      8e-3
    ]
  },
  {
    baja: 55,
    capa: 2,
    gan: -0.8,
    arm: [
      0.883,
      0.362,
      0.729,
      0.202,
      0.086,
      1,
      0.373,
      0.46,
      0.358,
      0.261,
      0.537,
      0.443,
      0.571,
      0.467,
      0.135,
      0.195,
      0.267,
      0.357,
      0.149,
      0.084,
      0.041,
      0.083,
      0.099,
      0.107,
      0.086,
      0.07,
      0.047,
      0.055,
      0.056,
      0.064,
      0.052,
      0.027,
      0.041,
      0.047,
      0.053,
      0.036,
      0.033,
      0.034,
      0.028,
      0.032,
      0.025,
      0.024,
      0.022,
      0.019,
      0.016,
      0.021,
      8e-3,
      9e-3,
      5e-3,
      0,
      0,
      0,
      0,
      0,
      5e-3,
      6e-3,
      7e-3,
      8e-3,
      4e-3,
      5e-3,
      7e-3,
      7e-3,
      7e-3,
      7e-3
    ]
  },
  {
    baja: 59,
    capa: 2,
    gan: -1.4,
    arm: [
      0.538,
      1,
      0.259,
      0.369,
      0.299,
      0.146,
      0.174,
      0.303,
      0.22,
      0.235,
      0.163,
      0.137,
      0.141,
      0.097,
      0.02,
      0.038,
      0.038,
      0.072,
      0.04,
      0.015,
      0.018,
      0.019,
      0.025,
      0.025,
      0.033,
      7e-3,
      0.013,
      7e-3,
      6e-3,
      9e-3,
      9e-3,
      6e-3,
      6e-3,
      0.011,
      9e-3,
      6e-3,
      4e-3,
      5e-3,
      5e-3,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ]
  },
  {
    baja: 63,
    capa: 1,
    gan: 1,
    arm: [
      0.427,
      1,
      0.244,
      0.462,
      0.237,
      0.15,
      0.258,
      0.346,
      0.401,
      0.207,
      0.077,
      0.098,
      0.094,
      0.096,
      0.14,
      0.121,
      0.067,
      0.045,
      0.054,
      0.045,
      0.016,
      0.022,
      0.025,
      0.012,
      8e-3,
      0.01,
      0.01,
      9e-3,
      0.011,
      0.014,
      0.011,
      0.01,
      0.01,
      0.011,
      6e-3,
      5e-3,
      9e-3,
      4e-3,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ]
  },
  {
    baja: 66,
    capa: 2,
    gan: 0,
    arm: [
      0.644,
      1,
      0.239,
      0.501,
      0.556,
      0.411,
      0.727,
      0.752,
      0.317,
      0.105,
      0.156,
      0.031,
      0.021,
      0.022,
      0.012,
      0.038,
      8e-3,
      9e-3,
      0.01,
      0,
      4e-3,
      0,
      0,
      0,
      5e-3,
      5e-3,
      5e-3,
      0,
      7e-3,
      7e-3,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ]
  },
  {
    baja: 69,
    capa: 1,
    gan: -0.4,
    arm: [
      0.267,
      0.243,
      1,
      0.456,
      0.199,
      0.527,
      0.435,
      0.243,
      0.359,
      0.209,
      0.085,
      0.088,
      0.016,
      0.017,
      0.022,
      0.029,
      0.01,
      5e-3,
      9e-3,
      0.014,
      0,
      0.01,
      0.012,
      5e-3,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ]
  },
  {
    baja: 70,
    capa: 1,
    gan: -0.4,
    arm: [
      1,
      0.211,
      0.55,
      0.689,
      0.607,
      0.672,
      0.256,
      0.226,
      0.145,
      0.109,
      0.016,
      0.043,
      0.045,
      0.023,
      0.026,
      0.015,
      0.014,
      6e-3,
      4e-3,
      9e-3,
      9e-3,
      7e-3,
      0,
      5e-3,
      0,
      5e-3,
      7e-3,
      0,
      5e-3,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ]
  },
  {
    baja: 75,
    capa: 1,
    gan: -0.4,
    arm: [
      0.79,
      0.287,
      0.707,
      1,
      0.645,
      0.32,
      0.199,
      0.109,
      0.031,
      6e-3,
      0.03,
      0.013,
      6e-3,
      0.01,
      0.013,
      0.015,
      0.037,
      0.013,
      0,
      0,
      5e-3,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ]
  }
];
var dib64 = (arm, mas = {}) => ({ osc: { forma: 4, ancho: 50, n: 64, arm }, ...mas });
var corrida = (arm, vuelta, mas = {}) => ({
  osc: { forma: 4, ancho: 50, n: 64, arm, fas: arm.map((_, k) => Math.round(-2 * Math.PI * (k + 1) * vuelta % (2 * Math.PI) * 1e3) / 1e3) },
  ...mas
});
var HABLA = { ft: 1, fc: 373, fr: 0, fi: 5.75, fat: 1, fal: 100, fdt: 636, fbp: 99, fst: 4335, fsl: 0, fkc: 98, f2t: 1, f2m: 0, f2c: 373, f2r: 0, f2i: 5.75, vat: 1, vdt: 1250, vbp: 28, vst: 2510, vsl: 0, vrt: 20, vvs: 40 };
var SAXO90_CAPA = { pl0: -100, pal: 0, vrt: 40, vvs: 40 };
var ANCHO90 = { ft: 1, fc: 1650, fr: 5, f2t: 1, f2m: 0, f2c: 9e3, f2r: 5, vat: 1, vrt: 1900, vvs: 40 };
var FABRICA = [
  {
    nombre: "Bajo de sierra",
    inst: TODO([osc(SIERRA)]),
    capa1: { ft: 1, fc: 180, fr: 25, fi: 3.5, fat: 2, fal: 100, fdt: 180, fbp: 20, fst: 400, fsl: 0, vat: 2, vdt: 300, vbp: 80, vst: 800, vsl: 60, vrt: 120 },
    general: { sub: 40 }
  },
  {
    nombre: "Cuerdas",
    inst: TODO([osc(SIERRA), osc(SIERRA, { afinar: 12, gan: -8 })]),
    capa1: { vat: 350, vrt: 600, ft: 1, fc: 2200, fr: 5 },
    capa2: { vat: 450, vrt: 600, ft: 1, fc: 3e3, fr: 5 },
    general: { desaf: 18, l1v: 5, l1p: 6, l1d: 0 }
  },
  {
    nombre: "\xD3rgano",
    inst: TODO([osc(SENO), osc(SENO, { afinar: 12, gan: -6 }), osc(SENO, { afinar: 19, gan: -10 })]),
    capa1: { vat: 5, vrt: 60, vvs: 0 },
    capa2: { vat: 5, vrt: 60, vvs: 0 },
    capa3: { vat: 5, vrt: 60, vvs: 0 },
    general: { l1v: 6, l1p: 15, l1d: 1 }
  },
  {
    nombre: "Campana",
    inst: TODO([osc(SENO)]),
    capa1: { vat: 1, vdt: 600, vbp: 40, vst: 2500, vsl: 0, vrt: 1200, mhm: 60, mhi: 55, mhz: 3.5 }
  },
  {
    nombre: "Punteo",
    inst: TODO([{ osc: { forma: CUADRADA, ancho: 30 } }]),
    capa1: { ft: 1, fc: 400, fr: 30, fi: 4, fat: 1, fal: 100, fdt: 120, fbp: 0, fsl: 0, vat: 1, vdt: 250, vbp: 30, vst: 600, vsl: 0, vrt: 150, mrm: 25, mrf: 60 }
  },
  {
    // (2026-11-29) la onda dibujada: un bulto en el 5.º armónico
    nombre: "Saxo",
    inst: TODO([{ osc: { forma: 4, ancho: 50, n: 32, arm: [0.3, 0.25, 0.1, 0.4, 1, 0.3, 0.1, 0.1, 0.1, 0.2, 0.1, 0.1, 0.08, 0.08, 0.06, 0.06] } }]),
    capa1: { vat: 40, vrt: 120, ft: 1, fc: 2500, fr: 15 },
    general: { l1v: 5, l1p: 5, l1d: 0 }
  },
  {
    // (2026-11-29) el sync: una sierra que va por dentro entre 1 y 9 veces más rápido, paseada por el vaivén 1
    nombre: "Barrido sync",
    inst: TODO([osc(SIERRA)]),
    capa1: { osy: 5, vat: 2, vdt: 300, vbp: 50, vst: 700, vsl: 25, vrt: 200 },
    general: { l1v: 7, l1p: 50, l1d: 5 }
  },
  {
    // (2026-11-29) la fila de ondas: de un seno a una guata, una sierra y una cuadrada, paseada
    // despacio por el vaivén 1 (destino Onda)
    nombre: "Paseo de ondas",
    inst: TODO([
      {
        osc: {
          forma: 4,
          ancho: 50,
          n: 32,
          arm: [1],
          cual: 0,
          fila: [{ n: 32, arm: [1] }, { n: 32, arm: [1, 0.35, 0.08] }, { n: 32, arm: ARM((k) => 1 / k) }, { n: 32, arm: ARM((k) => k % 2 ? 1 / k : 0) }]
        }
      }
    ]),
    capa1: { opo: 50, vat: 20, vrt: 300 },
    general: { l1v: 0.3, l1p: 50, l1d: 6 }
  },
  {
    // (2026-11-29) el unísono: siete sierras apenas desafinadas y abiertas a los dos lados
    nombre: "Sierra ancha",
    inst: TODO([osc(SIERRA)]),
    capa1: { uvo: 7, uaf: 30, uan: 90, vat: 15, vrt: 400, ft: 1, fc: 4500, fr: 10 }
  },
  {
    // (2026-11-30) la matriz: el vaivén 2 mueve el ancho del pulso, la intensidad abre el filtro y la
    // rueda lo abre más
    // (y la macro 1, «Brillo», abre el corte y baja la resonancia a la vez)
    nombre: "Pulso vivo",
    inst: { ...TODO([osc(CUADRADA)]), macros: ["Brillo"] },
    capa1: { vat: 5, vrt: 250, ft: 1, fc: 900, fr: 20 },
    general: { l2v: 0.6, l2p: 0, m1f: 2, m1d: 8, m1c: 70, m2f: 6, m2d: 3, m2c: 40, m3f: 9, m3d: 3, m3c: 60, m4f: 11, m4d: 3, m4c: 60, m5f: 11, m5d: 4, m5c: -30 }
  },
  {
    // (2026-11-30) el filtro Morph: una sierra que pasa de una vocal a otra con el vaivén 1
    nombre: "Sierra que habla",
    inst: { ...TODO([osc(SIERRA)]), macros: ["Vocal"] },
    capa1: { ft: 4, zcu: 0, zmo: 50, ztr: 20, vat: 20, vrt: 300 },
    general: { l1v: 0.5, l1p: 0, m1f: 1, m1d: 11, m1c: 50, m2f: 11, m2d: 12, m2c: 80 }
  },
  {
    // (2026-11-30) de los samples del M1 medidos el 29: un órgano de ciclo fijo (50, 63 y 100 % en los
    // tres primeros armónicos, 9 % el 4.º, 8 % el 8.º)
    nombre: "\xD3rgano cl\xE1sico",
    inst: TODO([{ osc: { forma: 4, ancho: 50, n: 16, arm: [0.5, 0.63, 1, 0.09, 0, 0, 0, 0.08] } }]),
    capa1: { vat: 4, vrt: 80, vvs: 0 },
    general: { l1v: 6, l1p: 10, l1d: 1 }
  },
  {
    // el piano medido: un ataque brillante que se apaga en 20 ms sobre un ciclo fijo (100, 63, 20,
    // 32, 4, 14 y 6 %)
    nombre: "Piano digital",
    inst: TODO([
      { osc: { forma: 4, ancho: 50, n: 16, arm: [1, 0.63, 0.2, 0.32, 0.04, 0.14, 0.06] } },
      { osc: { forma: 4, ancho: 50, n: 16, arm: [1, 0.8, 0.7, 0.6, 0.5, 0.45, 0.4, 0.35] }, gan: -4 }
    ]),
    capa1: { vat: 1, vdt: 400, vbp: 60, vst: 4e3, vsl: 0, vrt: 400 },
    capa2: { vat: 0.5, vdt: 20, vbp: 20, vst: 80, vsl: 0, vrt: 40 }
  },
  {
    // los pasos: una sierra con el corte movido por dieciséis pasos en semicorcheas
    nombre: "Pasos de filtro",
    inst: TODO([osc(SIERRA)]),
    capa1: { ft: 1, fc: 400, fr: 45, vat: 2, vrt: 200 },
    general: { pav: 2, pal: 16, pas: 15, m1f: 15, m1d: 3, m1c: 60, pa1: 100, pa2: 20, pa3: 60, pa4: 0, pa5: 80, pa6: 30, pa7: 100, pa8: 10, pa9: 70, pa10: 20, pa11: 90, pa12: 0, pa13: 60, pa14: 40, pa15: 100, pa16: 20 }
  },
  {
    // FM entre capas: la capa 1 (un seno 3,5 veces más agudo, con el nivel abajo: no se oye) modula a
    // la 2; su envolvente corta da el golpe de campana
    nombre: "Campana FM",
    inst: TODO([osc(SENO, { afinar: 21.69 }), osc(SENO)]),
    capa1: { niv: -40, vat: 0.5, vdt: 1500, vbp: 0, vsl: 0, vrt: 1500 },
    capa2: { xmo: 2, xmi: 60, vat: 0.5, vdt: 3e3, vbp: 20, vst: 4e3, vsl: 0, vrt: 2e3 }
  },
  {
    // el anillo: una cuadrada por un seno que no es armónico
    nombre: "Anillo met\xE1lico",
    inst: TODO([osc(SENO, { afinar: 7.4 }), osc(CUADRADA)]),
    capa1: { niv: -40 },
    capa2: { xmo: 1, xmi: 100, ft: 1, fc: 5e3, vat: 1, vdt: 800, vbp: 30, vst: 2e3, vsl: 20, vrt: 600 }
  },
  {
    // ligado con portamento: tocando sin soltar, la nota se desliza
    nombre: "Solista ligado",
    inst: TODO([osc(SIERRA), osc(CUADRADA, { afinar: -12, gan: -6 })]),
    capa1: { ft: 1, fc: 2500, fr: 25, vat: 5, vrt: 150 },
    capa2: { vat: 5, vrt: 150 },
    general: { mono: 2, porta: 120, l1v: 5, l1p: 8, l1d: 0 }
  },
  {
    // mono con portamento corto y un poco de ruido rosa
    nombre: "Bajo deslizado",
    inst: TODO([osc(SIERRA)]),
    capa1: { ft: 1, fc: 300, fr: 30, fi: 3, fat: 1, fal: 100, fdt: 200, fbp: 10, fsl: 0, vat: 1, vrt: 80 },
    general: { mono: 1, porta: 60, sub: 30, ruido: 8, ruidoColor: 1 }
  },
  {
    // (2026-11-30) dos filtros en serie: un pasa bajos que abre la envolvente y un pasa altos fijo
    nombre: "Doble filtro",
    inst: TODO([osc(SIERRA), osc(SIERRA, { afinar: 0.12 })]),
    capa1: { ft: 1, fc: 700, fr: 45, fi: 2.5, fat: 5, fal: 100, fdt: 400, fbp: 20, fsl: 0, f2t: 2, f2c: 250, f2r: 20, vat: 2, vrt: 250 },
    capa2: { ft: 1, fc: 700, fr: 45, fi: 2.5, fat: 5, fal: 100, fdt: 400, fbp: 20, fsl: 0, f2t: 2, f2c: 250, f2r: 20, vat: 2, vrt: 250 }
  },
  {
    // dos pasa banda en paralelo, como dos formantes de voz
    nombre: "Dos bandas",
    inst: TODO([osc(SIERRA)]),
    capa1: { ft: 3, fc: 600, fr: 60, f2t: 3, f2m: 1, f2c: 1800, f2r: 60, f2b: 50, vat: 30, vrt: 300 },
    general: { l1v: 0.4, l1p: 0, m1f: 1, m1d: 15, m1c: 20 }
  },
  {
    // el formante: un seno cuyo brillo barre el vaivén 1, con tres voces de unísono
    nombre: "Formante que barre",
    inst: TODO([osc(SENO)]),
    capa1: { ofo: 40, uvo: 3, uaf: 15, uan: 60, vat: 20, vrt: 400 },
    general: { l1v: 0.25, l1p: 0, m1f: 1, m1d: 16, m1c: 40 }
  },
  {
    nombre: "Solista cuadrado",
    inst: TODO([osc(CUADRADA)]),
    capa1: { vat: 8, vrt: 150, ft: 1, fc: 3e3, fr: 20 },
    general: { l1v: 5.5, l1p: 12, l1d: 0, dist: 6 }
  },
  // --- (2026-12-01, JP: «hay que hacer más preset») ---
  {
    // pad: cinco sierras al unísono por el cubo Vocales; el vaivén 1 pasea la vocal y la macro la abre
    nombre: "Coro de vocales",
    inst: { ...TODO([osc(SIERRA)]), macros: ["Vocal"] },
    capa1: { uvo: 5, uaf: 18, uan: 80, ft: 4, zcu: 0, zmo: 30, ztr: 40, vat: 400, vrt: 900 },
    general: { l1v: 0.15, l1p: 0, m1f: 1, m1d: 11, m1c: 40, m2f: 11, m2d: 12, m2c: 60 }
  },
  {
    // bajo: la envolvente del filtro abre el cubo de pasa bajos a pasa banda en cada nota
    nombre: "Bajo a banda",
    inst: TODO([osc(SIERRA)]),
    capa1: { ft: 4, zcu: 1, zmo: 0, ztr: 30, fat: 1, fal: 100, fdt: 250, fbp: 0, fsl: 0, vat: 1, vrt: 120 },
    general: { mono: 1, sub: 25, m1f: 4, m1d: 11, m1c: 80 }
  },
  {
    // el cubo Peine: el vaivén 2 corre las muescas media octava, como un flanger lento
    nombre: "Peine que gira",
    inst: TODO([osc(SIERRA), osc(SIERRA, { afinar: 0.07 })]),
    capa1: { ft: 4, zcu: 2, zmo: 60, ztr: 0, vat: 150, vrt: 600 },
    capa2: { ft: 4, zcu: 2, zmo: 60, ztr: 0, vat: 150, vrt: 600 },
    general: { vol: -3, l2v: 0.2, l2p: 0, m1f: 2, m1d: 12, m1c: 50 }
  },
  {
    // el cubo Fase: siete muescas que se abren y se cierran despacio sobre un pulso al unísono
    nombre: "Fase lenta",
    inst: TODO([osc(CUADRADA)]),
    capa1: { uvo: 3, uaf: 12, uan: 70, ft: 4, zcu: 3, zmo: 50, ztr: 0, vat: 200, vrt: 800 },
    general: { l1v: 0.12, l1p: 0, m1f: 1, m1d: 11, m1c: 50 }
  },
  {
    // marimba: un triángulo corto por el cubo Madera y el cuerpo de madera de los modificadores
    nombre: "Marimba de madera",
    inst: TODO([osc(1)]),
    capa1: { ft: 4, zcu: 4, zmo: 30, ztr: 40, mcm: 60, mcy: 0, mct: 1, vat: 0.5, vdt: 500, vbp: 0, vst: 500, vsl: 0, vrt: 400 }
  },
  {
    // campana: un seno por el cubo Metal con las resonancias encendidas y el resonador
    nombre: "Campana de metal",
    inst: TODO([osc(SENO), osc(SENO, { afinar: 19.02, gan: -8 })]),
    capa1: { ft: 4, zcu: 5, zmo: 40, ztr: 70, mrm: 30, mrf: 60, mrz: 1, vat: 0.5, vdt: 2500, vbp: 0, vst: 3e3, vsl: 0, vrt: 2500 },
    capa2: { vat: 0.5, vdt: 800, vbp: 0, vst: 1e3, vsl: 0, vrt: 800 }
  },
  {
    // una radio vieja: el cubo Teléfono, un poco de distorsión y ruido café
    nombre: "Radio vieja",
    inst: TODO([osc(SIERRA)]),
    capa1: { ft: 4, zcu: 6, zmo: 100, ztr: 60, vat: 5, vrt: 200 },
    general: { dist: 10, dmez: 60, ruido: 12, ruidoColor: 2 }
  },
  {
    // cuerdas: dos capas de sierras al unísono, ataque lento y un vibrato apenas
    nombre: "Cuerdas anchas",
    inst: TODO([osc(SIERRA), osc(SIERRA, { afinar: -12, gan: -6 })]),
    capa1: { uvo: 6, uaf: 25, uan: 90, ft: 1, fc: 3500, fr: 10, vat: 350, vrt: 900 },
    capa2: { uvo: 4, uaf: 20, uan: 60, ft: 1, fc: 2e3, fr: 10, vat: 450, vrt: 900 },
    general: { vol: -5, l1v: 5.2, l1p: 6, l1d: 0 }
  },
  {
    // metales: el filtro se abre rápido, la altura entra desde un poco abajo y los armónicos le dan brillo
    nombre: "Metales",
    inst: TODO([osc(SIERRA), osc(SIERRA, { afinar: 0.1 })]),
    capa1: { ft: 1, fc: 600, fr: 15, fi: 3, fat: 40, fal: 100, fdt: 300, fbp: 60, fsl: 60, pi: 1, pl0: -100, pat: 0.5, pdt: 60, mhm: 25, mhi: 20, mhz: 2, vat: 30, vrt: 200 },
    capa2: { ft: 1, fc: 600, fr: 15, fi: 3, fat: 40, fal: 100, fdt: 300, fbp: 60, fsl: 60, vat: 30, vrt: 200 }
  },
  {
    // los pasos a la altura: un arpegio menor (0, 3, 7 y 12 semitonos) en semicorcheas
    nombre: "Arpegio de pasos",
    inst: TODO([osc(CUADRADA)]),
    capa1: { ft: 1, fc: 2500, fr: 20, vat: 2, vrt: 150 },
    general: { pav: 2, pal: 8, pas: 0, m1f: 15, m1d: 0, m1c: 100, pa1: 0, pa2: 25, pa3: 58.33, pa4: 100, pa5: 58.33, pa6: 25, pa7: 0, pa8: 25 }
  },
  {
    // solo ruido rosa por un pasa banda que el vaivén 1 mueve despacio (el oscilador, callado en la
    // zona: el ruido no pasa por ese volumen)
    nombre: "Viento",
    inst: TODO([osc(SENO, { gan: -40 })]),
    capa1: { ft: 3, fc: 900, fr: 55, vat: 600, vrt: 1500 },
    general: { ruido: 90, ruidoColor: 1, l1v: 0.15, l1p: 70, l1d: 2 }
  },
  {
    // el sync movido por el vaivén 1 y la rueda, en un solista ligado
    nombre: "Sync que canta",
    inst: TODO([osc(SIERRA)]),
    capa1: { osy: 2, ft: 1, fc: 4e3, fr: 15, vat: 3, vrt: 200 },
    general: { mono: 2, porta: 80, l1v: 0.8, l1p: 0, m1f: 1, m1d: 5, m1c: 30, m2f: 9, m2d: 5, m2c: 60 }
  },
  {
    // un pad que respira: el vaivén 1 sube y baja el volumen, y la fila de ondas va de un seno a una sierra
    nombre: "Pad que respira",
    inst: TODO([
      { osc: { forma: 4, ancho: 50, n: 32, arm: [1], cual: 0, fila: [{ n: 32, arm: [1] }, { n: 32, arm: ARM((k) => 1 / k) }] } },
      osc(SENO, { afinar: 12, gan: -10 })
    ]),
    capa1: { opo: 30, uvo: 3, uaf: 15, uan: 70, vat: 600, vrt: 1200 },
    capa2: { vat: 800, vrt: 1200 },
    general: { vol: -3, l1v: 0.2, l1p: 35, l1d: 1, l2v: 0.07, l2p: 0, m1f: 2, m1d: 6, m1c: 50 }
  },
  {
    // bajo cuadrado con el sub una octava abajo y el filtro que se cierra
    nombre: "Bajo con sub",
    inst: TODO([osc(CUADRADA)]),
    capa1: { ft: 1, fc: 250, fr: 25, fi: 2.5, fat: 1, fal: 100, fdt: 180, fbp: 0, fsl: 0, vat: 1, vrt: 100 },
    general: { mono: 1, sub: 60, subOct: 0, subForma: 0 }
  },
  {
    // un golpe de caja: triángulo muy corto, ruido blanco y el cuerpo de caja
    nombre: "Golpe de caja",
    inst: TODO([osc(1, { afinar: -12 })]),
    capa1: { mcm: 70, mcy: 2, mct: 1.2, pi: 12, pl0: 100, pat: 0.5, pdt: 40, vat: 0.5, vdt: 180, vbp: 0, vst: 180, vsl: 0, vrt: 150 },
    general: { ruido: 35 }
  },
  // (2026-12-30, JP: «ponele Piano 12bit»): el primero con audios, el Salamander Grand Piano
  // en 12 bits (ver `muestras/piano12/LEEME.md`).
  {
    nombre: "Piano 12bit",
    ...PIANO12,
    capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 350 },
    general: { vol: -1.5 }
  },
  { nombre: "Piano", ...PIANO, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 350 }, general: { vol: -3.5 } },
  // (2026-12-30, JP: «crea los preset, se escuchan bien») las percusiones de VCSL, en calidad completa.
  // El volumen (JP: «normalizar el volumen o bajarlo para que queden todas iguales»): medido con la
  // misma frase en cada uno, todos quedan en el mismo RMS y ninguno pasa de −1 dBFS
  { nombre: "Marimba", ...MARIMBA, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 300 }, general: { vol: -4.5 } },
  { nombre: "Vibr\xE1fono", ...VIBRAFONO, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 600 }, general: { vol: -12 } },
  { nombre: "Xil\xF3fono", ...XILOFONO, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 250 }, general: { vol: -1 } },
  { nombre: "Glockenspiel", ...GLOCKENSPIEL, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 500 }, general: { vol: -2.5 } },
  { nombre: "Clavec\xEDn", ...CLAVECIN, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 150 }, general: { vol: -2 } },
  { nombre: "Arpa", ...ARPA, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 800 }, general: { vol: -1.5 } },
  { nombre: "\xD3rgano de tubos", ...ORGANO, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 4e3 }, general: { vol: -3.5 } },
  { nombre: "Flauta traversa", ...FLAUTA, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 1e3 }, general: { mono: 2, porta: 40, liga: 1, vol: -2.5, l1f: 0, l1v: 5.15, l1p: 8, l1d: 0, l1e: 300, l1s: 150, l1t: 5e3, l2f: 0, l2v: 5.15, l2p: 37, l2d: 1, l2e: 300, l2s: 150, l2t: 5e3 } },
  { nombre: "Clarinete", ...CLARINETE, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 1e3 }, general: { mono: 2, porta: 40, liga: 1, vol: -1.5 } },
  { nombre: "Oboe", ...OBOE, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 1e3 }, general: { mono: 2, porta: 40, liga: 1, vol: -2, l1f: 0, l1v: 4.7, l1p: 7, l1d: 0, l1e: 300, l1s: 150, l1t: 5e3, l2f: 0, l2v: 4.7, l2p: 37, l2d: 1, l2e: 300, l2s: 150, l2t: 5e3 } },
  { nombre: "Tromb\xF3n", ...TROMBON, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 1e3 }, general: { mono: 2, porta: 40, liga: 1, vol: 1, l1f: 0, l1v: 4.75, l1p: 9, l1d: 0, l1e: 300, l1s: 150, l1t: 5e3, l2f: 0, l2v: 4.75, l2p: 32, l2d: 1, l2e: 300, l2s: 150, l2t: 5e3 } },
  { nombre: "Saxo tenor", ...SAXO, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 1e3 }, general: { mono: 2, porta: 40, liga: 1, vol: 0, l1f: 0, l1v: 4.9, l1p: 10, l1d: 0, l1e: 300, l1s: 150, l1t: 5e3, l2f: 0, l2v: 4.9, l2p: 27, l2d: 1, l2e: 300, l2s: 150, l2t: 5e3 } },
  { nombre: "Flauta dulce contralto", ...DULCE, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 1e3 }, general: { mono: 2, porta: 40, liga: 1, vol: -4.5, l1f: 0, l1v: 5.15, l1p: 7, l1d: 0, l1e: 300, l1s: 150, l1t: 5e3, l2f: 0, l2v: 5.15, l2p: 42, l2d: 1, l2e: 300, l2s: 150, l2t: 5e3 } },
  { nombre: "Tuba", ...TUBA, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 1e3 }, general: { mono: 2, porta: 40, liga: 1, vol: -2.5 } },
  { nombre: "P\xEDccolo", ...PICCOLO, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 1e3 }, general: { mono: 2, porta: 40, liga: 1, vol: -3.5, l1f: 0, l1v: 5.15, l1p: 8, l1d: 0, l1e: 300, l1s: 150, l1t: 5e3, l2f: 0, l2v: 5.15, l2p: 37, l2d: 1, l2e: 300, l2s: 150, l2t: 5e3 } },
  { nombre: "Saxello", ...SAXELLO, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 1e3 }, general: { mono: 2, porta: 40, liga: 1, vol: -5, l1f: 0, l1v: 5.25, l1p: 11, l1d: 0, l1e: 300, l1s: 150, l1t: 5e3, l2f: 0, l2v: 5.25, l2p: 19, l2d: 1, l2e: 300, l2s: 150, l2t: 5e3 } },
  { nombre: "Ocarina", ...OCARINA, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 1e3 }, general: { mono: 2, porta: 40, liga: 1, vol: -5, l1f: 0, l1v: 4.75, l1p: 11, l1d: 0, l1e: 300, l1s: 150, l1t: 5e3, l2f: 0, l2v: 4.75, l2p: 38, l2d: 1, l2e: 300, l2s: 150, l2t: 5e3 } },
  { nombre: "Ocarina peque\xF1a", ...OCACHICA, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 1e3 }, general: { mono: 2, porta: 40, liga: 1, vol: -6.5, l1f: 0, l1v: 4.75, l1p: 11, l1d: 0, l1e: 300, l1s: 150, l1t: 5e3, l2f: 0, l2v: 4.75, l2p: 38, l2d: 1, l2e: 300, l2s: 150, l2t: 5e3 } },
  { nombre: "Flauta dulce soprano", ...SOPRANO, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 1e3 }, general: { mono: 2, porta: 40, liga: 1, vol: 2.5, l1f: 0, l1v: 5.15, l1p: 7, l1d: 0, l1e: 300, l1s: 150, l1t: 5e3, l2f: 0, l2v: 5.15, l2p: 42, l2d: 1, l2e: 300, l2s: 150, l2t: 5e3 } },
  { nombre: "Flauta dulce tenor", ...TENOR, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 1e3 }, general: { mono: 2, porta: 40, liga: 1, ligaT: 10, vol: -2.5, l1f: 0, l1v: 5.6, l1p: 8, l1d: 0, l1e: 300, l1s: 150, l1t: 5e3, l2f: 0, l2v: 5.6, l2p: 45, l2d: 1, l2e: 300, l2s: 150, l2t: 5e3 } },
  { nombre: "Flauta dulce bajo", ...BAJO, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 1e3 }, general: { mono: 2, porta: 40, liga: 1, vol: -4.5, l1f: 0, l1v: 5.45, l1p: 11, l1d: 0, l1e: 300, l1s: 150, l1t: 5e3, l2f: 0, l2v: 5.45, l2p: 45, l2d: 1, l2e: 300, l2s: 150, l2t: 5e3 } },
  { nombre: "Piano vertical", ...VERTICAL, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 350 }, general: { vol: -3.5 } },
  { nombre: "Campanas de mano", ...CHIMES, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 1200 }, general: { vol: -7.5 } },
  { nombre: "Mbira", ...MBIRA, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 400 }, general: { vol: -2 } },
  { nombre: "Dan tranh", ...DANTRANH, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 600 }, general: { vol: -2.5 } },
  { nombre: "Arpa folk", ...ARPAFOLK, capa1: { niv: 10, vat: 0, vdt: 2e4, vsl: 100, vrt: 800 }, general: { vol: 0 } },
  { nombre: "Strumstick", ...STRUMSTICK, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 500 }, general: { vol: -3 } },
  { nombre: "Viol\xEDn pizzicato", ...VIOLINPIZZ, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 200 }, general: { vol: 4.5 } },
  { nombre: "Viola pizzicato", ...VIOLAPIZZ, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 200 }, general: { vol: -4 } },
  { nombre: "Copas de vidrio", ...COPAS, capa1: { vat: 0, vdt: 2e4, vsl: 100, vrt: 1500 }, general: { vol: -7 } },
  // (2026-12-30, JP: «si es eléctrico, ¿no se puede simular desde la onda?») el piano FM del TX81Z,
  // hecho con osciladores, medido contra las muestras del TX81Z de VCSL (JP eligió este y no las
  // muestras; «le faltan agudos»: más FM y la capa 3 lleva también el 3.º, 7.º, 9.º y 11.º; medido en la
  // frase, el brillo queda cerca del de las muestras salvo sobre 8 kHz; se probó la onda de 32
  // armónicos y más pegada, y JP se quedó con esta: «es más FM y sin esos agudos chillones») (capa 1: seno a la octava que
  // modula sin oírse; capa 2: el seno que suena, con su FM —salen los armónicos impares—; capa 3: una
  // onda dibujada con el 2.º, 3.º y 7.º armónicos y el brillo del 13.º y el 15.º, que se apaga antes)
  {
    nombre: "Piano FM",
    inst: TODO([osc(SENO, { afinar: 12 }), osc(SENO), { osc: { forma: 4, ancho: 50, n: 16, arm: [0, 1, 0.5, 0, 0, 0, 0.3, 0, 0.08, 0, 0.06, 0, 0.18, 0, 0.14, 0] } }]),
    capa1: { niv: -40, vat: 0.5, vdt: 1200, vbp: 45, vst: 2500, vsl: 0, vrt: 300 },
    capa2: { xmo: 2, xmi: 34, vat: 0.5, vdt: 1e3, vbp: 55, vst: 5e3, vsl: 0, vrt: 300 },
    capa3: { vat: 0.5, vdt: 450, vbp: 48, vst: 3e3, vsl: 0, vrt: 200 },
    general: { vol: -12 }
  },
  {
    // dos capas de «digital 1» a 9,7 centésimas: cada armónico entra y sale a su velocidad, y parece que habla
    nombre: "Habladora",
    inst: TODO([dib64(DIGITAL1, { afinar: -12 }), corrida(DIGITAL1, 0.165, { afinar: -12 })]),
    capa1: { ...HABLA },
    capa2: { ...HABLA, afi: -0.1 },
    // (chorus y salón, como lo lleva el M1; JP, 2026-12-31: «dale suena bien»)
    general: { vol: -3, fx1t: 5, fx1r: 10, fx1p: 60, fx1v: 0.3, fx1m: 40, fx2t: 1, fx2l: 2.4, fx2r: 20, fx2b: 6e3, fx2m: 25 }
  },
  {
    // un oscilador por nota, con once ondas repartidas en el teclado; el ataque parte desafinado abajo y
    // sube, distinto según la onda (por eso van en tres capas): 12, 48 u 80 centésimas
    nombre: "Saxo digital",
    inst: {
      zonas: SAXO90.map((x, i) => ({
        baja: i ? x.baja : 0,
        alta: SAXO90[i + 1] ? SAXO90[i + 1].baja - 1 : 127,
        raiz: x.baja,
        capas: [...Array.from({ length: x.capa - 1 }, () => ({ m: null })), dib64(x.arm, { gan: x.gan })]
      }))
    },
    capa1: { ...SAXO90_CAPA, pi: 0.12, pat: 60, vat: 12 },
    capa2: { ...SAXO90_CAPA, pi: 0.48, pat: 78, vat: 12 },
    capa3: { ...SAXO90_CAPA, pi: 0.8, pat: 170, vat: 30 },
    general: { l1v: 4.9, l1p: 4, l1d: 0, vol: -5 }
  },
  {
    // una sierra con el corte quieto y un chorus estéreo lento (unas 2,6 centésimas arriba en una oreja y
    // abajo en la otra, como se midió)
    nombre: "Mono ancho",
    inst: TODO([osc(SIERRA)]),
    capa1: { ...ANCHO90 },
    general: { mono: 1, vol: -4, fx1t: 5, fx1r: 10, fx1p: 30, fx1v: 0.14, fx1m: 50 }
  }
];
function estadoDeFabrica(P, params) {
  const parameterValues = {};
  for (const p of params) parameterValues[p.id] = { id: p.id, value: p.defecto, normalized: false };
  for (const n of [1, 2, 3])
    for (const [k, x] of Object.entries(P[`capa${n}`] || {})) {
      const id = `c${n}${k}`;
      if (parameterValues[id]) parameterValues[id].value = x;
    }
  for (const [k, x] of Object.entries(P.general || {})) if (parameterValues[k]) parameterValues[k].value = x;
  const muestras = {};
  for (const [m, archivo] of Object.entries(P.muestras || {})) muestras[m] = { url: `muestras/${archivo}`, nombre: archivo.split("/").pop() };
  return { parameterValues, inst: JSON.parse(JSON.stringify(P.inst)), muestras };
}
var empaquetar = (nombre, estado) => ({ formato: FORMATO, version: 1, nombre, estado });
function desempaquetar(d) {
  if (!d || typeof d !== "object" || d.formato !== FORMATO && !FORMATOS_ANTES.includes(d.formato) || !d.estado || typeof d.estado !== "object") return null;
  return { nombre: typeof d.nombre === "string" ? d.nombre : "", estado: d.estado };
}
var sinDireccion = (nodo) => Object.values(nodo.muestras || {}).filter((x) => !x.url).length;
var limpiarOnda = (o) => {
  if (!o || typeof o !== "object" || !Array.isArray(o.arm)) return null;
  const n = [16, 32, 64].includes(Number(o.n)) ? Number(o.n) : 32;
  const num = (l, k) => Array.isArray(l) && Number.isFinite(Number(l[k])) ? Number(l[k]) : 0;
  return {
    n,
    arm: Array.from({ length: n }, (_, k) => Math.min(1, Math.max(0, num(o.arm, k)))),
    fas: Array.from({ length: n }, (_, k) => num(o.fas, k))
  };
};
var empaquetarOnda = (nombre, osc2) => ({ formato: FORMATO_ONDA, version: 1, nombre, onda: limpiarOnda(osc2) });
function desempaquetarOnda(d) {
  if (!d || typeof d !== "object" || d.formato !== FORMATO_ONDA && !FORMATOS_ONDA_ANTES.includes(d.formato)) return null;
  const onda = limpiarOnda(d.onda);
  return onda ? { nombre: typeof d.nombre === "string" ? d.nombre : "", onda } : null;
}

// wirwir/caratula.js
var N = nucleoWirwir(osciladorWirwir, filtroZWirwir, efectosWirwir);
var NOTA_BAJA = 24;
var NOTA_ALTA = 108;
var NOMBRES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
var nombreNota = (n) => `${NOMBRES[(n % 12 + 12) % 12]}${Math.floor(n / 12) - 1}`;
var negra = (n) => [1, 3, 6, 8, 10].includes((n % 12 + 12) % 12);
var entre = (x, a, b) => Math.min(b, Math.max(a, x));
var copia = (x) => JSON.parse(JSON.stringify(x));
var boton = (texto, alClic, titulo) => {
  const b = el("button", `font:inherit;font-size:11px;color:${v("tinta")};background:${v("pantalla")};border:1px solid ${v("borde")};padding:1px 6px;cursor:pointer;`, texto);
  b.type = "button";
  if (titulo) b.title = titulo;
  b.addEventListener("click", alClic);
  return b;
};
function crearCaratula(nodo) {
  let inst = copia(nodo.inst);
  let zSel = inst.zonas.length ? 0 : -1;
  let cSel = 0;
  let vivo = null;
  const guardar = () => nodo.ponerInstrumento(copia(inst));
  const zona = () => zSel >= 0 ? inst.zonas[zSel] : null;
  const capa = () => {
    const z = zona();
    return z ? z.capas[cSel] || null : null;
  };
  const caja = el(
    "div",
    `display:inline-flex;flex-direction:column;box-sizing:border-box;width:568px;user-select:none;background:${v("fondo")};color:${v("tinta")};border:1px solid ${v("borde")};font:12px/1.3 var(--pzw-letra,system-ui,sans-serif);`
  );
  const cabecera = el("div", `display:flex;flex-wrap:wrap;align-items:center;gap:3px;padding:6px 8px;border-bottom:1px solid ${v("borde")};`);
  cabecera.append(el("span", "font-weight:bold;font-size:13px;margin-right:4px;", "Wirwir"));
  const filaPresets = el("div", `display:flex;flex-wrap:wrap;align-items:center;gap:4px;padding:4px 8px;border-bottom:1px solid ${v("borde")};`);
  const estiloCampo = `font:inherit;font-size:11px;color:${v("tinta")};background:${v("pantalla")};border:1px solid ${v("borde")};padding:1px 4px;`;
  const selPreset = el("select", `${estiloCampo}max-width:230px;`);
  const nombrePreset = el("input", `${estiloCampo}width:120px;`);
  nombrePreset.placeholder = t("Nombre del preset");
  nombrePreset.addEventListener("keydown", (ev) => ev.stopPropagation());
  const avisoPreset = el("span", `color:${v("tinta2")};font-size:11px;`);
  const avisar = (texto) => {
    avisoPreset.textContent = texto;
    clearTimeout(avisar.reloj);
    avisar.reloj = setTimeout(() => avisoPreset.textContent = "", 4e3);
  };
  const pz = nodo.pz || {};
  let enCaja = [];
  const leerCaja = async () => {
    if (typeof pz.presets !== "function") return [];
    try {
      const l = await pz.presets();
      return Array.isArray(l) ? l.filter((x) => x && typeof x.nombre === "string" && desempaquetar(x.datos)) : [];
    } catch {
      return [];
    }
  };
  const llenarPresets = async (elegido = "") => {
    enCaja = await leerCaja();
    const opcion = (valor, texto) => {
      const o = el("option", "", texto);
      o.value = valor;
      return o;
    };
    const fab = el("optgroup");
    fab.label = t("De f\xE1brica");
    FABRICA.forEach((P, i) => fab.append(opcion(`f${i}`, t(P.nombre))));
    const grupos = [opcion("", `\u2014 ${t("Preset")} \u2014`), fab];
    if (typeof pz.presets === "function") {
      const caja2 = el("optgroup");
      caja2.label = t("En la caja");
      for (const x of enCaja) caja2.append(opcion(`c:${x.nombre}`, x.nombre));
      grupos.push(caja2);
    }
    selPreset.replaceChildren(...grupos);
    selPreset.value = elegido;
  };
  const aplicar = async (estado) => {
    const base = estadoDeFabrica({ inst: estado.inst || { zonas: [] } }, N.PARAMS);
    await nodo.setState({ ...estado, parameterValues: { ...base.parameterValues, ...estado.parameterValues || {} }, inst: estado.inst || base.inst });
  };
  selPreset.addEventListener("change", () => {
    const val = selPreset.value;
    if (!val) return;
    if (val.startsWith("f")) {
      const P = FABRICA[Number(val.slice(1))];
      if (P) void aplicar(estadoDeFabrica(P, N.PARAMS));
      nombrePreset.value = "";
    } else if (val.startsWith("c:")) {
      const x = enCaja.find((y) => `c:${y.nombre}` === val);
      const d = x && desempaquetar(x.datos);
      if (d) void aplicar(d.estado);
      nombrePreset.value = x ? x.nombre : "";
    }
  });
  const estadoActual = async () => {
    const e = await nodo.getState();
    const n = sinDireccion(nodo);
    if (n) avisar(t("Los audios abiertos desde el computador no quedan en el preset"));
    return e;
  };
  const nombreOAvisar = () => {
    const nombre = nombrePreset.value.trim();
    if (!nombre) {
      nombrePreset.focus();
      avisar(t("Falta el nombre del preset"));
    }
    return nombre;
  };
  const enLaCaja = typeof pz.guardarPreset === "function";
  const botonGuardar = boton(t("Guardar"), async () => {
    const nombre = nombreOAvisar();
    if (!nombre) return;
    const r = await pz.guardarPreset({ nombre, datos: empaquetar(nombre, await estadoActual()) });
    if (r === false) return avisar(t("No se pudo guardar en la caja"));
    await llenarPresets(`c:${nombre}`);
    if (!avisoPreset.textContent) avisar(t("Guardado en la caja"));
  });
  const botonBorrar = boton(t("Borrar"), async () => {
    const val = selPreset.value;
    if (!val.startsWith("c:") || typeof pz.borrarPreset !== "function") return;
    await pz.borrarPreset(val.slice(2));
    await llenarPresets();
    nombrePreset.value = "";
  });
  const botonBajar = boton(t("Bajar"), async () => {
    const nombre = nombrePreset.value.trim() || "Wirwir";
    const blob = new Blob([JSON.stringify(empaquetar(nombre, await estadoActual()), null, 1)], { type: "application/json" });
    const a = el("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${nombre.replace(/[\\/:*?"<>|]+/g, "_")}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2e3);
  });
  const subida = el("input");
  subida.type = "file";
  subida.accept = ".json,application/json";
  subida.style.display = "none";
  subida.addEventListener("change", async () => {
    const f = subida.files && subida.files[0];
    subida.value = "";
    if (!f) return;
    let d = null;
    try {
      d = desempaquetar(JSON.parse(await f.text()));
    } catch {
      d = null;
    }
    if (!d) return avisar(t("Ese archivo no es un preset de Wirwir"));
    await aplicar(d.estado);
    nombrePreset.value = d.nombre;
    selPreset.value = "";
  });
  const botonSubir = boton(t("Subir"), () => subida.click());
  botonGuardar.title = t("Guardar en la caja");
  botonBajar.title = t("Bajar archivo");
  botonSubir.title = t("Subir archivo");
  filaPresets.append(selPreset, nombrePreset, ...enLaCaja ? [botonGuardar, botonBorrar] : [], botonBajar, botonSubir, subida);
  filaPresets.append(avisoPreset);
  void llenarPresets();
  const tec = lienzo(536, 52);
  tec.c.style.cursor = "pointer";
  const marcoTec = el("div", "padding:8px 10px 4px;");
  marcoTec.append(tec.c);
  const anchoTecla = 536 / (NOTA_ALTA - NOTA_BAJA + 1);
  const xNota = (n) => (n - NOTA_BAJA) * anchoTecla;
  const notaEn = (x) => entre(Math.floor(x / anchoTecla) + NOTA_BAJA, NOTA_BAJA, NOTA_ALTA);
  tec.c.addEventListener("pointerdown", (ev) => {
    const r = tec.c.getBoundingClientRect();
    const n = notaEn((ev.clientX - r.left) * 536 / r.width);
    const i = inst.zonas.findIndex((z) => n >= z.baja && n <= z.alta);
    if (i >= 0) {
      zSel = i;
      cSel = 0;
      pintarTodo();
    }
  });
  const filaZona = el("div", `display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:4px 10px 6px;border-bottom:1px solid ${v("borde")};`);
  const titZona = el("span", "font-weight:bold;");
  const fmtNota = (x) => nombreNota(Math.round(x));
  const cBaja = casilla({ nombre: t("Desde"), min: 0, max: 127, paso: 1, porDefecto: 36, formato: fmtNota, alCambiar: (x) => ponerZona({ baja: Math.round(x) }) });
  const cAlta = casilla({ nombre: t("Hasta"), min: 0, max: 127, paso: 1, porDefecto: 36, formato: fmtNota, alCambiar: (x) => ponerZona({ alta: Math.round(x) }) });
  const cRaiz = casilla({ nombre: t("Ra\xEDz"), min: 0, max: 127, paso: 1, porDefecto: 60, formato: fmtNota, alCambiar: (x) => ponerZona({ raiz: Math.round(x) }) });
  const iGolpe = interruptor({ nombre: t("Golpe"), porDefecto: false, alCambiar: (si) => ponerZona({ golpe: si }) });
  iGolpe.el.title = t("Golpe (bater\xEDa)");
  const etiqueta = (texto, control) => {
    const s = el("span", "display:inline-flex;align-items:center;gap:4px;");
    s.append(el("span", `color:${v("tinta2")};`, texto), control);
    return s;
  };
  const zonaNueva = (golpe, tajadas = false) => {
    const ocupada = (n) => inst.zonas.some((z2) => n >= z2.baja && n <= z2.alta);
    let z;
    if (tajadas) {
      let n = 48;
      while (n < 127 && ocupada(n)) n++;
      z = { baja: n, alta: n, raiz: n, golpe: true, tajadas: true, sens: 50, capas: [{}] };
    } else if (golpe) {
      let n = 36;
      while (n < 127 && ocupada(n)) n++;
      z = { baja: n, alta: n, raiz: n, golpe: true, capas: [{}] };
    } else {
      let a = NOTA_BAJA;
      while (a < NOTA_ALTA && ocupada(a)) a++;
      let b = a;
      while (b < NOTA_ALTA && !ocupada(b + 1)) b++;
      z = { baja: a, alta: b, raiz: entre(60, a, b), golpe: false, capas: [{}] };
    }
    inst.zonas.push(z);
    zSel = inst.zonas.length - 1;
    cSel = 0;
    guardar();
    pintarTodo();
  };
  const borrarZona = () => {
    if (zSel < 0) return;
    inst.zonas.splice(zSel, 1);
    zSel = Math.min(zSel, inst.zonas.length - 1);
    cSel = 0;
    guardar();
    pintarTodo();
  };
  filaZona.append(
    titZona,
    etiqueta(t("Desde"), cBaja.el),
    etiqueta(t("Hasta"), cAlta.el),
    etiqueta(t("Ra\xEDz"), cRaiz.el),
    iGolpe.el,
    boton(`+ ${t("Piano")}`, () => zonaNueva(false), t("Nueva zona de piano")),
    boton(`+ ${t("Bater\xEDa")}`, () => zonaNueva(true), t("Nueva zona de bater\xEDa")),
    boton(`+ ${t("Tajadas")}`, () => zonaNueva(true, true), t("Nueva zona de tajadas")),
    boton("\xD7", borrarZona, t("Borrar zona"))
  );
  const ponerZona = (campos) => {
    const z = zona();
    if (!z) return;
    Object.assign(z, campos);
    if (z.alta < z.baja) [z.baja, z.alta] = [z.alta, z.baja];
    ajustarTajadas(z);
    guardar();
    pintarTodo();
  };
  const ajustarTajadas = (z) => {
    if (!z || !z.tajadas) return;
    let n = 1;
    for (const c of z.capas) if (Array.isArray(c.cortes)) n = Math.max(n, c.cortes.length);
    z.alta = Math.min(127, z.baja + n - 1);
    z.raiz = z.baja;
    z.golpe = true;
  };
  const ponerCortes = (cortes) => {
    const z = zona();
    const c = capa();
    if (!z || !c) return;
    c.cortes = cortes.length ? cortes.map((x) => Math.round(x * 1e4) / 1e4) : [0];
    ajustarTajadas(z);
    guardar();
    pintarTodo();
  };
  const detectar = () => {
    const z = zona();
    const c = capa();
    if (z && c && durDe()) ponerCortes(nodo.detectarGolpes(c.m, z.sens === void 0 ? 50 : z.sens));
  };
  const filaCapas = el("div", "display:flex;align-items:center;gap:6px;padding:6px 10px 2px;");
  const botonesCapa = [0, 1, 2].map((k) => {
    const b = boton(`${t("Capa")} ${k + 1}`, () => {
      const z = zona();
      if (!z) return;
      if (!z.capas[k]) {
        while (z.capas.length <= k) z.capas.push({});
        guardar();
      }
      cSel = k;
      pintarTodo();
    });
    return b;
  });
  const nombreAudio = el("span", `flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:${v("tinta2")};`);
  const archivo = el("input");
  archivo.type = "file";
  archivo.accept = "audio/*";
  archivo.style.display = "none";
  archivo.addEventListener("change", async () => {
    const f = archivo.files && archivo.files[0];
    archivo.value = "";
    if (!f || !capa()) return;
    const m = await nodo.cargarArchivo(f);
    ponerAudio(m);
  });
  const quitarCapa = () => {
    const z = zona();
    if (!z || z.capas.length <= 1) return;
    z.capas.splice(cSel, 1);
    cSel = Math.max(0, cSel - 1);
    guardar();
    pintarTodo();
  };
  const selFuente = elegidor({
    nombre: t("Fuente"),
    opciones: [t("Audio"), t("Oscilador")],
    alCambiar: (i) => {
      const c = capa();
      if (!c) return;
      if (i === 1) c.osc = c.osc || { forma: 2, ancho: 50 };
      else delete c.osc;
      guardar();
      pintarTodo();
    }
  });
  const botonAbrir = boton(t("Abrir archivo"), () => archivo.click());
  const elegirDeAnfitrion = nodo.pz && typeof nodo.pz.elegirAudio === "function" ? nodo.pz.elegirAudio : null;
  const botonPz = boton(t("Desde Pizarrita"), async () => {
    if (!capa() || !elegirDeAnfitrion) return;
    const r = await elegirDeAnfitrion();
    if (!r || !r.url || !capa()) return;
    const m = await nodo.cargarDireccion(r.url, r.nombre);
    ponerAudio(m);
  });
  if (!elegirDeAnfitrion) botonPz.style.display = "none";
  filaCapas.append(selFuente.el, nombreAudio, botonPz, botonAbrir, archivo, boton("\xD7", quitarCapa, t("Quitar capa")));
  const filaDir = el("div", "display:flex;align-items:center;gap:6px;padding:2px 10px 4px;");
  const ayuda = el("div", `padding:6px 10px 0;color:${v("tinta2")};font-size:11px;`, t("Arrastrar las marcas: d\xF3nde parte, el loop y el fin"));
  const dir = el("input", `flex:1;min-width:0;font:inherit;font-size:11px;color:${v("tinta")};background:${v("pantalla")};border:1px solid ${v("borde")};padding:1px 4px;`);
  dir.placeholder = t("Direcci\xF3n web del audio");
  const cargarDir = async () => {
    const url = dir.value.trim();
    if (!url || !capa()) return;
    const m = await nodo.cargarDireccion(url);
    dir.value = "";
    ponerAudio(m);
  };
  dir.addEventListener("keydown", (ev) => {
    ev.stopPropagation();
    if (ev.key === "Enter") void cargarDir();
  });
  filaDir.append(dir, boton(t("Cargar"), () => void cargarDir()));
  const ponerAudio = (m) => {
    const c = capa();
    if (!c) return;
    const viejo = c.m;
    Object.assign(c, { m, ini: 0, lIni: void 0, lFin: void 0, fin: void 0, cortes: void 0 });
    if (viejo && !inst.zonas.some((z) => z.capas.some((x) => x.m === viejo))) nodo.quitarMuestra(viejo);
    guardar();
    pintarTodo();
  };
  const onda = lienzo(536, 110);
  const marcoOnda = el("div", "padding:2px 10px 4px;");
  marcoOnda.append(onda.c);
  const MARCAS = ["ini", "lIni", "lFin", "fin"];
  let tomada = null;
  const durDe = () => {
    const c = capa();
    if (c && c.osc) return 0;
    const mu = c && nodo.muestras[c.m];
    return mu && mu.estado === "lista" ? mu.dur : 0;
  };
  const marcaDe = (c, k, dur) => {
    if (k === "ini") return c.ini || 0;
    if (k === "fin") return c.fin === void 0 || c.fin === null ? dur : c.fin;
    if (k === "lIni") return c.lIni === void 0 || c.lIni === null ? marcaDe(c, "ini", dur) : c.lIni;
    return c.lFin === void 0 || c.lFin === null ? marcaDe(c, "fin", dur) : c.lFin;
  };
  const xDe = (s, dur) => dur > 0 ? s / dur * 536 : 0;
  const enTajadas = () => !!(zona() && zona().tajadas);
  const cortesDe = (c) => Array.isArray(c.cortes) ? c.cortes : [];
  const marcasDe = (c, dur) => enTajadas() ? [...cortesDe(c).map((s, i) => ({ k: `c${i}`, s })), { k: "fin", s: marcaDe(c, "fin", dur) }] : MARCAS.filter((k) => c.loop || k !== "lIni" && k !== "lFin").map((k) => ({ k, s: marcaDe(c, k, dur) }));
  const segDe = (ev, dur) => {
    const r = onda.c.getBoundingClientRect();
    return entre((ev.clientX - r.left) * 536 / r.width / 536 * dur, 0, dur);
  };
  const marcaCerca = (c, dur, x) => {
    let mejor = null;
    let dist = 7;
    for (const mk of marcasDe(c, dur)) {
      const d = Math.abs(xDe(mk.s, dur) - x);
      if (d < dist) {
        dist = d;
        mejor = mk.k;
      }
    }
    return mejor;
  };
  const tajadaEn = (c, s, dur) => {
    const cs = cortesDe(c);
    if (s >= marcaDe(c, "fin", dur)) return -1;
    let i = -1;
    for (let k = 0; k < cs.length; k++) if (cs[k] <= s) i = k;
    return i;
  };
  onda.c.addEventListener("pointerdown", (ev) => {
    const c = capa();
    const dur = durDe();
    if (!c || !dur) return;
    const s = segDe(ev, dur);
    const mejor = marcaCerca(c, dur, xDe(s, dur));
    if (!mejor) {
      if (enTajadas()) {
        const i = tajadaEn(c, s, dur);
        if (i >= 0) nodo.tocar(zona().baja + i);
      }
      return;
    }
    tomada = mejor;
    try {
      onda.c.setPointerCapture(ev.pointerId);
    } catch (e) {
    }
  });
  onda.c.addEventListener("pointermove", (ev) => {
    const c = capa();
    const dur = durDe();
    if (!tomada || !c || !dur) return;
    const s = segDe(ev, dur);
    if (enTajadas()) {
      const cs = cortesDe(c);
      if (tomada === "fin") {
        c.fin = Math.round(entre(s, cs.length ? cs[cs.length - 1] + 5e-3 : 0, dur) * 1e4) / 1e4;
      } else {
        const i = Number(tomada.slice(1));
        const lo2 = i > 0 ? cs[i - 1] + 5e-3 : 0;
        const hi2 = i + 1 < cs.length ? cs[i + 1] - 5e-3 : marcaDe(c, "fin", dur) - 5e-3;
        cs[i] = Math.round(entre(s, lo2, Math.max(lo2, hi2)) * 1e4) / 1e4;
      }
      pintarOnda();
      return;
    }
    const orden = MARCAS.indexOf(tomada);
    const lo = orden > 0 ? marcaDe(c, MARCAS[orden - 1], dur) : 0;
    const hi = orden < 3 ? marcaDe(c, MARCAS[orden + 1], dur) : dur;
    c[tomada] = Math.round(entre(s, lo, hi) * 1e4) / 1e4;
    pintarOnda();
  });
  onda.c.addEventListener("dblclick", (ev) => {
    const c = capa();
    const dur = durDe();
    if (!c || !dur || !enTajadas()) return;
    const s = segDe(ev, dur);
    const k = marcaCerca(c, dur, xDe(s, dur));
    const cs = cortesDe(c).slice();
    if (k && k !== "fin") {
      if (cs.length <= 1) return;
      cs.splice(Number(k.slice(1)), 1);
    } else if (!k && s < marcaDe(c, "fin", dur)) {
      cs.push(s);
      cs.sort((x, y) => x - y);
    } else return;
    ponerCortes(cs);
  });
  const soltarMarca = () => {
    if (!tomada) return;
    tomada = null;
    guardar();
  };
  onda.c.addEventListener("pointerup", soltarMarca);
  onda.c.addEventListener("pointercancel", soltarMarca);
  const filaCapa = el("div", "display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;padding:2px 10px 6px;");
  const ponerCapa = (campos) => {
    const c = capa();
    if (!c) return;
    Object.assign(c, campos);
    guardar();
    pintarOnda();
    pintarEstirar();
  };
  const iLoop = interruptor({ nombre: t("Loop"), porDefecto: false, alCambiar: (si) => ponerCapa({ loop: si }) });
  const altura = (k) => interruptor({
    nombre: [t("Entrada"), t("Loop"), t("Release")][k],
    porDefecto: true,
    alCambiar: (si) => {
      const c = capa();
      if (!c) return;
      const alt = Array.isArray(c.alt) ? c.alt.slice() : [true, true, true];
      alt[k] = si;
      ponerCapa({ alt });
    }
  });
  const iAlt = [altura(0), altura(1), altura(2)];
  const pGan = perilla({ nombre: t("Volumen"), min: -40, max: 12, paso: 0.5, porDefecto: 0, formato: (x) => `${numero(x, 1)} dB`, alCambiar: (x) => ponerCapa({ gan: x }) });
  const pPan = perilla({ nombre: t("Paneo"), min: -1, max: 1, paso: 0.01, porDefecto: 0, formato: (x) => Math.abs(x) < 5e-3 ? "C" : `${x < 0 ? "I" : "D"} ${Math.round(Math.abs(x) * 100)}`, alCambiar: (x) => ponerCapa({ pan: x }) });
  const pAfin = perilla({ nombre: t("Afinaci\xF3n"), min: -24, max: 24, paso: 0.01, porDefecto: 0, formato: (x) => `${numero(x, 2)} st`, alCambiar: (x) => ponerCapa({ afinar: x }) });
  const altCaja = el("span", "display:inline-flex;align-items:center;gap:16px;");
  altCaja.append(el("span", `color:${v("tinta2")};`, t("Con la altura de la nota:")), ...iAlt.map((x) => x.el));
  const perillasCapa = el("span", "display:inline-flex;gap:10px;margin-left:auto;");
  perillasCapa.append(pGan.el, pPan.el, pAfin.el);
  const ponerOsc = (campos) => {
    const c = capa();
    if (!c || !c.osc) return;
    c.osc = { ...c.osc, ...campos };
    guardar();
    pintarTodo();
  };
  const selForma = elegidor({ nombre: t("Forma"), opciones: [t("Seno"), t("Tri\xE1ngulo"), t("Sierra"), t("Cuadrada"), t("Dibujada")], alCambiar: (i) => ponerOsc({ forma: i }) });
  const pAncho = perilla({ nombre: t("Ancho"), min: 5, max: 95, paso: 1, porDefecto: 50, formato: (x) => `${Math.round(x)} %`, alCambiar: (x) => ponerOsc({ ancho: Math.round(x) }) });
  const oscCaja = el("span", "display:inline-flex;align-items:center;gap:10px;");
  const formaCaja = el("span", "display:inline-flex;align-items:center;gap:4px;");
  formaCaja.append(el("span", `color:${v("tinta2")};`, t("Forma")), selForma.el);
  oscCaja.append(formaCaja, pAncho.el);
  filaCapa.append(iLoop.el, altCaja, oscCaja, perillasCapa);
  const esDibujada = (c = capa()) => !!(c && c.osc && Math.round(Number(c.osc.forma) || 0) === 4);
  const CUANTOS = [16, 32, 64];
  const PARTIR = [
    ["Seno", (k) => k === 1 ? 1 : 0],
    ["Sierra", (k) => 1 / k],
    ["Cuadrada", (k) => k % 2 ? 1 / k : 0],
    ["Guata", (k) => [1, 0.35, 0.08][k - 1] || 0],
    ["\xD3rgano", (k) => ({ 1: 1, 2: 0.7, 4: 0.5, 8: 0.35 })[k] || 0],
    // (un bulto en el 5.º armónico, como una nariz: lo que hace sonar a caña)
    ["Saxo", (k) => [0.3, 0.25, 0.1, 0.4, 1, 0.3, 0.1, 0.1, 0.1, 0.2, 0.1, 0.1, 0.08, 0.08, 0.06, 0.06][k - 1] || 0],
    // (2026-12-30) las SYNTH90_: ondas de los sintetizadores de los noventa; con 64 armónicos van enteras
    // (JP eligió los nombres, los de las ondas del M1; la del saxo es el ciclo de la zona grave, y la sierra
    // del M1 es exacta: igual a «Sierra»)
    ["SYNTH90_Digital1", (k) => DIGITAL1[k - 1] || 0],
    ["SYNTH90_TenorSax", (k) => SAXO90[0].arm[k - 1] || 0],
    ["SYNTH90_SawWave", (k) => 1 / k]
  ];
  const armDe = (c) => {
    const A = N.armonicosDeOsc(c.osc);
    return { n: A.n, arm: Array.from(A.arm), fas: Array.from(A.fas) };
  };
  const selCuantos = elegidor({
    nombre: t("Arm\xF3nicos"),
    opciones: CUANTOS.map(String),
    alCambiar: (i) => {
      const c = capa();
      if (!esDibujada(c)) return;
      const A = armDe(c);
      const n = CUANTOS[i];
      ponerOsc({ n, arm: Array.from({ length: n }, (_, k) => A.arm[k] || 0), fas: Array.from({ length: n }, (_, k) => A.fas[k] || 0) });
    }
  });
  const barras = lienzo(536, 84);
  barras.c.style.touchAction = "none";
  barras.c.style.cursor = "ns-resize";
  const filaArm = el("div", "display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;margin-bottom:4px;");
  const RAYA = "\u2014";
  const selPartir = { el: el("select", `${estiloCampo}max-width:150px;`), poner: (x) => selPartir.el.value = x };
  selPartir.el.setAttribute("aria-label", t("Partir de:"));
  const nombreOnda = el("input", `${estiloCampo}width:110px;`);
  nombreOnda.placeholder = t("Nombre de la onda");
  nombreOnda.addEventListener("keydown", (ev) => ev.stopPropagation());
  let ondasCaja = [];
  const llenarOndas = async () => {
    ondasCaja = [];
    if (typeof pz.presets === "function") {
      try {
        const l = await pz.presets();
        for (const x of Array.isArray(l) ? l : []) {
          const d = x && desempaquetarOnda(x.datos);
          if (d) ondasCaja.push({ llave: x.nombre, nombre: d.nombre || String(x.nombre).slice(EN_CAJA_ONDA.length), onda: d.onda });
        }
      } catch {
        ondasCaja = [];
      }
    }
    const opcion = (valor, texto) => {
      const o = el("option", "", texto);
      o.value = valor;
      return o;
    };
    const fab = el("optgroup");
    fab.label = t("De f\xE1brica");
    PARTIR.forEach(([nombre], i) => fab.append(opcion(`f${i}`, t(nombre))));
    const grupos = [opcion("", RAYA), fab];
    if (typeof pz.presets === "function") {
      const g = el("optgroup");
      g.label = t("En la caja");
      ondasCaja.forEach((x, i) => g.append(opcion(`c${i}`, x.nombre)));
      grupos.push(g);
    }
    selPartir.el.replaceChildren(...grupos);
    selPartir.el.value = "";
  };
  const ponerOnda = (o) => ponerOsc({ n: o.n, arm: o.arm.slice(), fas: o.fas.slice() });
  const MAX_ONDAS = 8;
  const filaDe = (c) => c && c.osc && Array.isArray(c.osc.fila) && c.osc.fila.length >= 2 ? c.osc.fila.slice(0, MAX_ONDAS) : null;
  const cualDe = (c) => {
    const f = filaDe(c);
    return f ? entre(Math.round(Number(c.osc.cual) || 0), 0, f.length - 1) : 0;
  };
  const verOnda = (i) => {
    const c = capa();
    const f = filaDe(c);
    if (!f || !esDibujada(c) || i === cualDe(c) || !f[i]) return;
    f[cualDe(c)] = armDe(c);
    c.osc = { ...c.osc, ...armDe({ osc: f[i] }), fila: f, cual: i };
    nombreOnda.value = "";
    guardar();
    pintarTodo();
  };
  const masOnda = boton(
    "+",
    () => {
      const c = capa();
      if (!esDibujada(c)) return;
      const cual = cualDe(c);
      const f = filaDe(c) || [armDe(c)];
      if (f.length >= MAX_ONDAS) return;
      f[cual] = armDe(c);
      f.splice(cual + 1, 0, armDe(c));
      c.osc = { ...c.osc, fila: f, cual: cual + 1 };
      guardar();
      pintarTodo();
    },
    t("Agregar una onda")
  );
  const menosOnda = boton(
    "\u2212",
    () => {
      const c = capa();
      const f = filaDe(c);
      if (!f || !esDibujada(c)) return;
      const cual = cualDe(c);
      f.splice(cual, 1);
      const q = Math.min(cual, f.length - 1);
      const osc2 = { ...c.osc, ...armDe({ osc: f[q] }) };
      if (f.length >= 2) {
        osc2.fila = f;
        osc2.cual = q;
      } else {
        delete osc2.fila;
        delete osc2.cual;
      }
      c.osc = osc2;
      nombreOnda.value = "";
      guardar();
      pintarTodo();
    },
    t("Quitar esta onda")
  );
  const botonesOndas = el("span", "display:inline-flex;gap:2px;");
  const filaOndas = el("div", "display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;margin-bottom:4px;");
  filaOndas.append(el("span", `color:${v("tinta2")};`, t("Ondas:")), botonesOndas, masOnda, menosOnda);
  const pintarOndas = () => {
    const c = capa();
    const f = filaDe(c);
    const cual = cualDe(c);
    const n = f ? f.length : 1;
    botonesOndas.replaceChildren(
      ...Array.from({ length: n }, (_, i) => {
        const b = boton(String(i + 1), () => verOnda(i));
        b.style.minWidth = "20px";
        if (i === cual) b.style.background = v("acento");
        return b;
      })
    );
    masOnda.disabled = n >= MAX_ONDAS;
    menosOnda.disabled = n < 2;
    masOnda.style.opacity = n >= MAX_ONDAS ? "0.4" : "";
    menosOnda.style.opacity = n < 2 ? "0.4" : "";
  };
  selPartir.el.addEventListener("change", () => {
    const val = selPartir.el.value;
    selPartir.el.value = "";
    const c = capa();
    if (!val || !esDibujada(c)) return;
    if (val.startsWith("f")) {
      const f = PARTIR[Number(val.slice(1))][1];
      const n = armDe(c).n;
      ponerOsc({ n, arm: Array.from({ length: n }, (_, k) => Math.round(f(k + 1) * 1e3) / 1e3), fas: Array.from({ length: n }, () => 0) });
      nombreOnda.value = "";
    } else {
      const x = ondasCaja[Number(val.slice(1))];
      if (!x) return;
      ponerOnda(x.onda);
      nombreOnda.value = x.nombre;
    }
  });
  const nombreDeOnda = () => {
    const nombre = nombreOnda.value.trim();
    if (!nombre) {
      nombreOnda.focus();
      avisar(t("Falta el nombre de la onda"));
    }
    return nombre;
  };
  const guardarOnda = boton(t("Guardar"), async () => {
    const c = capa();
    const nombre = nombreDeOnda();
    if (!nombre || !esDibujada(c)) return;
    const r = await pz.guardarPreset({ nombre: EN_CAJA_ONDA + nombre, datos: empaquetarOnda(nombre, armDe(c)) });
    if (r === false) return avisar(t("No se pudo guardar en la caja"));
    await llenarOndas();
    avisar(t("Guardado en la caja"));
  });
  const borrarOnda = boton(t("Borrar"), async () => {
    const nombre = nombreOnda.value.trim();
    const x = ondasCaja.find((y) => y.nombre === nombre);
    if (!x || typeof pz.borrarPreset !== "function") return;
    await pz.borrarPreset(x.llave);
    await llenarOndas();
    nombreOnda.value = "";
  });
  const bajarOnda = boton(t("Bajar"), () => {
    const c = capa();
    if (!esDibujada(c)) return;
    const nombre = nombreOnda.value.trim() || t("Onda");
    const blob = new Blob([JSON.stringify(empaquetarOnda(nombre, armDe(c)), null, 1)], { type: "application/json" });
    const a = el("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${nombre.replace(/[\\/:*?"<>|]+/g, "_")}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2e3);
  });
  const subidaOnda = el("input");
  subidaOnda.type = "file";
  subidaOnda.accept = ".json,application/json";
  subidaOnda.style.display = "none";
  subidaOnda.addEventListener("change", async () => {
    const f = subidaOnda.files && subidaOnda.files[0];
    subidaOnda.value = "";
    if (!f || !esDibujada()) return;
    let d = null;
    try {
      d = desempaquetarOnda(JSON.parse(await f.text()));
    } catch {
      d = null;
    }
    if (!d) return avisar(t("Ese archivo no es una onda de Wirwir"));
    ponerOnda(d.onda);
    nombreOnda.value = d.nombre;
  });
  const subirOnda = boton(t("Subir"), () => subidaOnda.click());
  guardarOnda.title = t("Guardar en la caja");
  bajarOnda.title = t("Bajar archivo");
  subirOnda.title = t("Subir archivo");
  filaArm.append(el("span", `color:${v("tinta2")};`, t("Arm\xF3nicos")), selCuantos.el, el("span", `color:${v("tinta2")};margin-left:8px;`, t("Partir de:")), selPartir.el);
  filaOndas.append(el("span", "flex:1;"), nombreOnda, ...enLaCaja ? [guardarOnda, borrarOnda] : [], bajarOnda, subirOnda, subidaOnda);
  void llenarOndas();
  const marcoArm = el("div", "padding:0 10px 6px;display:none;");
  marcoArm.append(filaOndas, filaArm, barras.c, el("div", `color:${v("tinta2")};font-size:11px;margin-top:3px;`, t("Arrastrar las barras: cu\xE1nto suena cada arm\xF3nico \xB7 dibujar sobre la onda: su forma")));
  let relojDib = 0;
  const guardarDeAPoco = () => {
    if (relojDib) return;
    relojDib = setTimeout(() => {
      relojDib = 0;
      guardar();
    }, 80);
  };
  const guardarYa = () => {
    clearTimeout(relojDib);
    relojDib = 0;
    guardar();
    pintarTodo();
  };
  const barraEn = (ev) => {
    const c = capa();
    if (!esDibujada(c)) return;
    const A = armDe(c);
    const r = barras.c.getBoundingClientRect();
    const k = entre(Math.floor((ev.clientX - r.left) / r.width * A.n), 0, A.n - 1);
    let x = entre(1 - (ev.clientY - r.top) / r.height * (84 / 70), 0, 1);
    if (x < 0.02) x = 0;
    A.arm[k] = Math.round(x * 1e3) / 1e3;
    c.osc = { ...c.osc, n: A.n, arm: A.arm, fas: A.fas };
    guardarDeAPoco();
    pintarOnda();
    pintarBarras();
  };
  let enBarras = false;
  barras.c.addEventListener("pointerdown", (ev) => {
    if (!esDibujada()) return;
    enBarras = true;
    barras.c.setPointerCapture(ev.pointerId);
    barraEn(ev);
  });
  barras.c.addEventListener("pointermove", (ev) => {
    if (enBarras) barraEn(ev);
  });
  for (const que of ["pointerup", "pointercancel"])
    barras.c.addEventListener(que, () => {
      if (!enBarras) return;
      enBarras = false;
      guardarYa();
    });
  const PUNTOS2 = 256;
  let trazo = null;
  let puntoAnt = null;
  const puntoDe = (ev) => {
    const r = onda.c.getBoundingClientRect();
    const x = (ev.clientX - r.left) * 536 / r.width;
    const y = (ev.clientY - r.top) * 110 / r.height;
    return { i: (Math.floor(x / 268 * PUNTOS2) % PUNTOS2 + PUNTOS2) % PUNTOS2, v: entre((55 - y) / 40, -1.2, 1.2) };
  };
  const trazar = (ev) => {
    const p = puntoDe(ev);
    const a = puntoAnt || p;
    let d = p.i - a.i;
    if (d > PUNTOS2 / 2) d -= PUNTOS2;
    if (d < -PUNTOS2 / 2) d += PUNTOS2;
    const pasos = Math.max(1, Math.abs(d));
    for (let q = 0; q <= pasos; q++) trazo[((a.i + Math.round(d * q / pasos)) % PUNTOS2 + PUNTOS2) % PUNTOS2] = a.v + (p.v - a.v) * q / pasos;
    puntoAnt = p;
    const c = capa();
    const n = armDe(c).n;
    c.osc = { ...c.osc, n, ...N.armonicosDeCiclo(trazo, n) };
    guardarDeAPoco();
    pintarOnda();
    pintarBarras();
  };
  onda.c.addEventListener("pointerdown", (ev) => {
    if (!esDibujada()) return;
    trazo = Float32Array.from(N.cicloDibujado(capa().osc, PUNTOS2));
    puntoAnt = null;
    onda.c.setPointerCapture(ev.pointerId);
    trazar(ev);
  });
  onda.c.addEventListener("pointermove", (ev) => {
    if (trazo) trazar(ev);
  });
  for (const que of ["pointerup", "pointercancel"])
    onda.c.addEventListener(que, () => {
      if (!trazo) return;
      trazo = null;
      guardarYa();
    });
  const pintarBarras = () => {
    const c = capa();
    if (!esDibujada(c)) return;
    const g = barras.g;
    const A = armDe(c);
    g.fillStyle = C.pantalla;
    g.fillRect(0, 0, 536, 84);
    g.strokeStyle = C.borde;
    g.strokeRect(0.5, 0.5, 535, 83);
    const ancho = 536 / A.n;
    const hueco = A.n === 64 ? 1 : 2;
    g.font = "9px system-ui, sans-serif";
    g.textAlign = "center";
    const cada = A.n === 16 ? 1 : A.n === 32 ? 4 : 8;
    for (let k = 0; k < A.n; k++) {
      g.fillStyle = C.acento;
      g.globalAlpha = 0.15;
      g.fillRect(k * ancho + hueco, 2, ancho - 2 * hueco, 68);
      g.globalAlpha = 1;
      g.fillRect(k * ancho + hueco, 70 - A.arm[k] * 68, ancho - 2 * hueco, A.arm[k] * 68);
      if (k === 0 || (k + 1) % cada === 0) {
        g.fillStyle = C.tinta2;
        g.fillText(String(k + 1), k * ancho + ancho / 2, 80);
      }
    }
  };
  const filaEstirar = el("div", `display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;padding:0 10px 8px;border-bottom:1px solid ${v("borde")};`);
  const titEstirar = el("span", `color:${v("tinta2")};`);
  const largoParte = (c, k) => {
    const dur = durDe();
    if (!c || !dur) return 0;
    if (enTajadas()) {
      const cs = cortesDe(c);
      return marcaDe(c, "fin", dur) - (cs.length ? cs[0] : 0);
    }
    if (!c.loop) return marcaDe(c, "fin", dur) - marcaDe(c, "ini", dur);
    const m = ["ini", "lIni", "lFin", "fin"].map((x) => marcaDe(c, x, dur));
    return m[k + 1] - m[k];
  };
  const ponerEst = (k, e) => {
    const c = capa();
    if (!c) return;
    const est = Array.isArray(c.est) ? c.est.slice(0, 3) : [];
    while (est.length < 3) est.push(null);
    est[k] = e;
    c.est = est;
    guardar();
  };
  const estiradores = [0, 1, 2].map((k) => {
    const caja2 = el("span", "display:inline-flex;align-items:center;gap:4px;");
    const rotulo = el("span", `color:${v("tinta2")};`, [t("Entrada"), t("Loop"), t("Release")][k]);
    const cMs = casilla({ nombre: t("Milisegundos"), min: 1, max: 2e4, paso: 1, porDefecto: 500, formato: (x) => `${Math.round(x)} ms`, alCambiar: (x) => ponerEst(k, { u: "ms", v: Math.round(x) }) });
    const cT = casilla({ nombre: t("Tiempos"), min: 0.25, max: 64, paso: 0.25, porDefecto: 1, formato: (x) => `${numero(x, 2)} \u2669`, alCambiar: (x) => ponerEst(k, { u: "t", v: Math.round(x * 4) / 4 }) });
    const sel = elegidor({
      nombre: t("Estirar al tempo"),
      opciones: [t("Sin estirar"), t("Milisegundos"), t("Tiempos")],
      alCambiar: (i) => {
        const s = largoParte(capa(), k);
        if (i === 0) ponerEst(k, null);
        else if (i === 1) ponerEst(k, { u: "ms", v: Math.max(1, Math.round(s * 1e3)) });
        else ponerEst(k, { u: "t", v: Math.max(0.25, Math.round(s * nodo.bpm / 60 * 4) / 4) });
        pintarEstirar();
      }
    });
    caja2.append(rotulo, sel.el, cMs.el, cT.el);
    return { el: caja2, rotulo, sel, cMs, cT };
  });
  filaEstirar.append(titEstirar, ...estiradores.map((x) => x.el));
  const pintarEstirar = () => {
    const c = capa();
    titEstirar.textContent = `${t("Estirar al tempo")} (${numero(nodo.bpm, 0)} bpm):`;
    filaEstirar.style.display = c && c.osc ? "none" : "flex";
    filaEstirar.style.opacity = c && durDe() ? "" : "0.4";
    const partes2 = !c || enTajadas() || !c.loop ? 1 : 3;
    estiradores.forEach((x, k) => {
      x.el.style.display = k < partes2 ? "inline-flex" : "none";
      x.rotulo.style.display = partes2 > 1 ? "" : "none";
      const e = c && Array.isArray(c.est) ? c.est[k] : null;
      const i = e && Number(e.v) > 0 ? e.u === "t" ? 2 : 1 : 0;
      x.sel.poner(i);
      x.cMs.el.style.display = i === 1 ? "" : "none";
      x.cT.el.style.display = i === 2 ? "" : "none";
      if (i === 1) x.cMs.poner(Number(e.v));
      if (i === 2) x.cT.poner(Number(e.v));
    });
  };
  const filaTajadas = el("div", "display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;padding:2px 10px 6px;");
  const pSens = perilla({
    nombre: t("Sensibilidad"),
    min: 0,
    max: 100,
    paso: 1,
    porDefecto: 50,
    formato: (x) => `${Math.round(x)} %`,
    alCambiar: (x) => {
      const z = zona();
      if (z) z.sens = Math.round(x);
    }
  });
  let partes = 16;
  const cPartes = casilla({ nombre: t("Partes"), min: 1, max: 64, paso: 1, porDefecto: 16, formato: (x) => String(Math.round(x)), alCambiar: (x) => partes = Math.round(x) });
  filaTajadas.append(
    boton(t("Detectar"), detectar, t("Detectar los golpes")),
    pSens.el,
    el("span", `color:${v("tinta2")};margin-left:8px;`, t("Partes")),
    cPartes.el,
    boton(t("Partes iguales"), () => {
      const c = capa();
      const dur = durDe();
      if (c && dur) ponerCortes(parejos(marcaDe(c, "fin", dur), partes));
    }),
    el("span", `margin-left:auto;color:${v("tinta2")};font-size:11px;`, t("Clic: o\xEDr la tajada \xB7 doble clic: agregar o quitar un corte"))
  );
  const moldeado = crearMoldeado(nodo, N, () => coloresDe(caja));
  moldeado.iniciar();
  const GRUPOS = [
    ["general", "General"],
    ["color", "Color"],
    ["v1", "Vaiv\xE9n 1"],
    ["v2", "Vaiv\xE9n 2"]
  ];
  GRUPOS.push(["macros", "Macros"]);
  GRUPOS.push(["pasos", "Pasos"]);
  GRUPOS.push(["fx", "FX"]);
  GRUPOS.push(["fx1", "FX 1"]);
  GRUPOS.push(["fx2", "FX 2"]);
  const textoDe = (p, x) => `${numero(x, p.dec !== void 0 ? p.dec : 0)}${p.unidad ? ` ${p.unidad}` : ""}`;
  const mandar = (id, x) => void nodo.setParameterValues({ [id]: { id, value: x, normalized: false } });
  const generales = {};
  const hojas = {};
  for (const [g, titulo2] of GRUPOS) {
    const ps = N.PARAMS.filter((p) => p.grupo === g);
    const lugares = Math.max(6, ps.reduce((n, p) => n + (p.tipo === "choice" ? 2 : 1), 0));
    const hoja = el("div", `display:grid;grid-template-columns:repeat(${lugares},minmax(0,1fr));gap:4px;align-items:start;`);
    for (const p of ps) {
      const nombre = t(p.corto || p.nombre);
      if (p.tipo === "choice") {
        const c = elegidor({ nombre, opciones: p.opciones.map((x) => t(x)), alCambiar: (i) => mandar(p.id, i) });
        c.poner(p.defecto);
        const celda = el("div", "display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0;grid-column:span 2;");
        celda.append(el("div", `color:${v("tinta2")};font-size:11px;white-space:nowrap;`, nombre), c.el);
        generales[p.id] = { ...c, poner: (x) => c.poner(Math.round(x)) };
        hoja.append(celda);
      } else {
        const c = perilla({
          nombre,
          min: p.min,
          max: p.max,
          paso: p.paso || 1,
          log: !!p.log,
          porDefecto: p.defecto,
          formato: (x) => textoDe(p, x),
          alCambiar: (x) => mandar(p.id, x)
        });
        generales[p.id] = c;
        hoja.append(c.el);
      }
    }
    hojas[g] = hoja;
  }
  const perillasFx = { 1: {}, 2: {} };
  for (const n of [1, 2]) {
    for (const c of ["l", "r", "p", "v", "f", "b", "m"]) perillasFx[n][c] = generales[`fx${n}${c}`];
    const lista = generales[`fx${n}t`];
    let tipoVisto = -1;
    const mostrarFx = (tipo) => {
      if (tipo === tipoVisto) return;
      tipoVisto = tipo;
      const usa = N.USA_FX[tipo] || [];
      for (const [c, k] of Object.entries(perillasFx[n])) k.el.style.display = usa.includes(c) ? "flex" : "none";
    };
    lista.el.addEventListener("change", () => {
      const tipo = Number(lista.el.value);
      for (const [c, x] of Object.entries(N.PARTIDA_FX[tipo] || {})) {
        mandar(`fx${n}${c}`, x);
        perillasFx[n][c].poner(x);
      }
      mostrarFx(tipo);
    });
    generales[`fx${n}t`] = {
      ...lista,
      poner: (x) => {
        lista.poner(x);
        mostrarFx(Math.round(x));
      }
    };
    mostrarFx(0);
  }
  const nombresMacro = () => Array.from({ length: N.MACROS }, (_, k) => Array.isArray(inst.macros) && typeof inst.macros[k] === "string" ? inst.macros[k] : "");
  const filaNombresMacro = el("div", `display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px;margin-bottom:2px;`);
  const camposMacro = Array.from({ length: N.MACROS }, (_, k) => {
    const c = el("input", `${estiloCampo}width:100%;box-sizing:border-box;text-align:center;`);
    c.placeholder = t(`Macro ${k + 1}`);
    c.maxLength = 24;
    c.addEventListener("keydown", (ev) => ev.stopPropagation());
    c.addEventListener("input", () => {
      const l = nombresMacro();
      l[k] = c.value.trim();
      inst.macros = l;
      guardar();
      pintarMacros();
    });
    filaNombresMacro.append(c);
    return c;
  });
  for (let k = 1; k <= N.MACROS; k++) if (generales[`mac${k}`] && generales[`mac${k}`].el.firstChild) generales[`mac${k}`].el.firstChild.style.display = "none";
  const pintarMacros = () => {
    const l = nombresMacro();
    camposMacro.forEach((c, k) => {
      if (document.activeElement !== c) c.value = t(l[k]);
    });
    const primera = N.FUENTES_M.indexOf("Macro 1");
    for (let r = 1; r <= N.RUTAS; r++) {
      const g = generales[`m${r}f`];
      const s = g && g.el && g.el.tagName === "SELECT" ? g.el : null;
      if (!s) continue;
      for (let k = 0; k < N.MACROS; k++) {
        const op = s.options[primera + k];
        if (op) op.textContent = l[k] ? `${t(`Macro ${k + 1}`)} \xB7 ${t(l[k])}` : t(`Macro ${k + 1}`);
      }
    }
  };
  const tablaMatriz = el("div", "display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 12px;align-items:start;");
  for (let r = 1; r <= N.RUTAS; r++) {
    const celda = el("div", `min-width:0;border:1px solid ${v("borde")};border-radius:3px;padding:4px 6px 2px;`);
    celda.append(el("div", `color:${v("tinta2")};font-size:11px;margin-bottom:3px;`, `${t("Ruta")} ${r}`));
    const cuerpoRuta = el("div", "display:flex;align-items:center;gap:6px;");
    const pila = el("div", "flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;");
    for (const x of ["f", "d", "k"]) {
      const p = N.PARAMS.find((q) => q.id === `m${r}${x}`);
      const c = elegidor({ nombre: `${t("Ruta")} ${r}: ${t(p.corto)}`, opciones: p.opciones.map((o) => t(o)), alCambiar: (i) => mandar(p.id, i) });
      c.poner(p.defecto);
      c.el.style.width = "100%";
      c.el.title = t(p.corto);
      generales[p.id] = { ...c, poner: (y) => c.poner(Math.round(y)) };
      pila.append(c.el);
    }
    const pc = N.PARAMS.find((q) => q.id === `m${r}c`);
    const k = perilla({ nombre: t(pc.corto), min: pc.min, max: pc.max, paso: pc.paso || 1, porDefecto: pc.defecto, formato: (y) => textoDe(pc, y), alCambiar: (y) => mandar(pc.id, y) });
    k.el.style.flex = "none";
    k.el.style.width = "56px";
    generales[pc.id] = k;
    cuerpoRuta.append(pila, k.el);
    celda.append(cuerpoRuta);
    tablaMatriz.append(celda);
  }
  const armarCapaFuente = () => {
    const lineaCapa = el("div", "display:grid;grid-template-columns:3fr 3fr 3fr;gap:6px;align-items:stretch;");
    for (const [nombre, cortos] of [["", ["niv", "afi", "ret"]], ["", ["xmo", "xmi"]], ["", ["uvo", "uaf", "uan"]]]) lineaCapa.append(conjunto(nombre ? t(nombre) : "", moldeado.crearGrupo(cortos, true)));
    return marco(conjunto(t("Capa"), conjunto(t("Onda"), moldeado.crearGrupo(["opo", "ope", "obe", "ofo", "osy", "ose"], true)), lineaCapa));
  };
  const NPASOS = 16;
  const valPasos = Array.from({ length: NPASOS }, () => 0);
  let largoPasos = 16;
  let enPasos = false;
  const lienzoPasos = lienzo(536, 70);
  lienzoPasos.c.style.touchAction = "none";
  lienzoPasos.c.style.cursor = "ns-resize";
  const pintarPasos = () => {
    const g = lienzoPasos.g;
    const C2 = coloresDe(caja);
    g.fillStyle = C2.pantalla;
    g.fillRect(0, 0, 536, 70);
    g.strokeStyle = C2.borde;
    g.strokeRect(0.5, 0.5, 535, 69);
    const ancho = 536 / NPASOS;
    g.font = "9px system-ui, sans-serif";
    g.textAlign = "center";
    for (let k = 0; k < NPASOS; k++) {
      g.globalAlpha = k < largoPasos ? 1 : 0.3;
      g.fillStyle = C2.acento;
      g.globalAlpha *= 0.15;
      g.fillRect(k * ancho + 2, 4, ancho - 4, 52);
      g.globalAlpha = k < largoPasos ? 1 : 0.3;
      g.fillRect(k * ancho + 2, 56 - valPasos[k] / 100 * 52, ancho - 4, valPasos[k] / 100 * 52);
      g.fillStyle = C2.tinta2;
      g.fillText(String(k + 1), k * ancho + ancho / 2, 67);
    }
    g.globalAlpha = 1;
  };
  const pasoEn = (ev) => {
    const r = lienzoPasos.c.getBoundingClientRect();
    const k = entre(Math.floor((ev.clientX - r.left) / r.width * NPASOS), 0, NPASOS - 1);
    const y = (ev.clientY - r.top) / r.height * 70;
    const x = Math.round(entre((56 - y) / 52, 0, 1) * 100);
    valPasos[k] = x;
    mandar(`pa${k + 1}`, x);
    pintarPasos();
  };
  lienzoPasos.c.addEventListener("pointerdown", (ev) => {
    enPasos = true;
    lienzoPasos.c.setPointerCapture(ev.pointerId);
    pasoEn(ev);
  });
  lienzoPasos.c.addEventListener("pointermove", (ev) => {
    if (enPasos) pasoEn(ev);
  });
  for (const que of ["pointerup", "pointercancel"]) lienzoPasos.c.addEventListener(que, () => enPasos = false);
  for (let k = 0; k < NPASOS; k++)
    generales[`pa${k + 1}`] = {
      poner: (x) => {
        const y = Number(x) || 0;
        if (y !== valPasos[k]) {
          valPasos[k] = y;
          pintarPasos();
        }
      },
      agarrada: () => enPasos
    };
  if (generales.pal) {
    const gPal = generales.pal;
    generales.pal = {
      ...gPal,
      poner: (x) => {
        gPal.poner(x);
        if (Math.round(x) !== largoPasos) {
          largoPasos = Math.round(x);
          pintarPasos();
        }
      }
    };
  }
  const marcoPasos = el("div", "margin-top:4px;");
  marcoPasos.append(lienzoPasos.c, el("div", `color:${v("tinta2")};font-size:11px;margin-top:3px;`, t("Arrastrar las barras: el valor de cada paso \xB7 van al tempo y se usan como fuente \xABPasos\xBB en la matriz")));
  pintarPasos();
  const titulo = (texto) => el("div", `color:${v("tinta2")};font-size:11px;margin:8px 0 2px;`, texto);
  const marco = (...hijos) => {
    const m = el("div", "padding:4px 10px 10px;");
    m.append(...hijos);
    return m;
  };
  const conjunto = (nombre, ...hijos) => {
    const c = el("div", `border:1px solid ${v("borde")};border-radius:3px;padding:2px 8px 6px;min-width:0;margin-top:6px;`);
    if (nombre) c.append(el("div", `color:${v("tinta2")};font-size:11px;margin-bottom:2px;`, nombre));
    c.append(...hijos);
    return c;
  };
  const pieza = (id, sinNombre) => {
    const e = generales[id].el;
    if (e.tagName !== "SELECT") return e;
    if (sinNombre) {
      e.style.width = "100%";
      e.title = e.getAttribute("aria-label") || "";
      return e;
    }
    e.parentElement.style.gridColumn = "";
    return e.parentElement;
  };
  const fila = (ids, lugares) => {
    const g = el("div", `display:grid;grid-template-columns:repeat(${lugares || ids.length},minmax(0,1fr));gap:4px;align-items:start;`);
    g.append(...ids.map((id) => pieza(id)));
    return g;
  };
  const celdaListas = (nombre, listas, perillas) => {
    const cuerpoC = el("div", "display:flex;align-items:center;gap:6px;");
    const pila = el("div", "flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;");
    pila.append(...listas.map((id) => pieza(id, true)));
    cuerpoC.append(pila, ...perillas.map((id) => {
      const e = pieza(id);
      e.style.flex = "none";
      e.style.width = "64px";
      return e;
    }));
    return conjunto(nombre, cuerpoC);
  };
  const ayudaTec = el("div", `padding:6px 10px 0;color:${v("tinta2")};font-size:11px;`, t("Clic en el teclado: elegir la zona"));
  const CARPETAS = [
    [
      "facil",
      "F\xE1cil",
      () => {
        filaZona.style.borderBottom = "none";
        filaZona.style.padding = "4px 0 2px";
        marcoTec.style.padding = "4px 0";
        ayudaTec.style.padding = "0";
        ayudaTec.style.flex = "1";
        const arribaZona = el("div", "display:flex;align-items:center;gap:4px;");
        arribaZona.append(ayudaTec, ...[...filaZona.children].slice(-4));
        return [marco(conjunto("", arribaZona, marcoTec, filaZona), conjunto("", hojas.general), conjunto(t("Filtro"), moldeado.crearCurva(), moldeado.crearGrupo(["ft", "fc", "fr", "fi"])))];
      }
    ],
    ["fuente", "Fuente", () => [ayuda, filaCapas, filaDir, marcoOnda, marcoArm, filaTajadas, (filaCapa.style.padding = "2px 0", marco(conjunto(t("Esta zona"), filaCapa))), filaEstirar, armarCapaFuente()]],
    ["filtro", "Filtro", () => (moldeado.ponerHoja("fil"), [moldeado.el])],
    ["volumen", "Volumen", () => (moldeado.ponerHoja("vol"), [moldeado.el])],
    ["altura", "Altura", () => (moldeado.ponerHoja("alt"), [moldeado.el])],
    [
      "control",
      "Control",
      () => {
        const tres = el("div", "display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 8px;align-items:start;");
        const cPasos = celdaListas(t("Pasos"), ["pav"], ["pal", "pas"]);
        cPasos.style.gridColumn = "1 / -1";
        cPasos.firstElementChild.nextElementSibling.style.maxWidth = "50%";
        lienzoPasos.c.style.width = "100%";
        lienzoPasos.c.style.marginTop = "4px";
        cPasos.append(lienzoPasos.c);
        tres.append(celdaListas(t("Vaiv\xE9n 1"), ["l1f", "l1d"], ["l1v", "l1p"]), celdaListas(t("Vaiv\xE9n 2"), ["l2f", "l2d"], ["l2v", "l2p"]), cPasos);
        return [marco(tres)];
      }
    ],
    [
      "matriz",
      "Matriz",
      () => [
        marco(
          titulo(t("Macros")),
          filaNombresMacro,
          hojas.macros,
          titulo(t("Matriz")),
          tablaMatriz
        )
      ]
    ],
    [
      "efectos",
      "Efectos",
      () => {
        const arriba = el("div", "display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 8px;align-items:start;");
        arriba.append(conjunto("", fila(["dist", "dmez"], 3)), conjunto("", fila(["ruido", "ruidoColor"], 3)));
        const sub = el("div", "display:grid;grid-template-columns:3fr 1fr;gap:0 8px;align-items:start;");
        sub.append(conjunto("", fila(["sub", "subOct", "subForma"], 5)), conjunto("", fila(["desaf"])));
        const dos = el("div", "display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 6px;align-items:stretch;");
        for (const [nombre, cortos] of [["", ["mhm", "mhi", "mhz"]], ["", ["mrm", "mrf", "mrz"]], ["", ["mcm", "mct", "mcy"]]]) dos.append(conjunto(nombre ? t(nombre) : "", moldeado.crearGrupo(cortos, true)));
        return [marco(arriba, sub, conjunto(t("Capa"), dos))];
      }
    ],
    [
      "fx",
      "FX",
      () => {
        const uno = (n) => {
          const g = el("div", "display:grid;grid-template-columns:2fr repeat(5,minmax(0,1fr));gap:4px;align-items:start;min-height:78px;");
          g.append(...["t", "l", "r", "p", "v", "f", "b", "m"].map((c) => pieza(`fx${n}${c}`)));
          return conjunto(t(`FX ${n}`), g);
        };
        return [marco(conjunto("", fila(["fxr"], 3)), uno(1), uno(2))];
      }
    ]
  ];
  const contenidos = {};
  const paginas = el("div", "height:450px;overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;");
  let carpeta = "fuente";
  const botonesCarpeta = {};
  cabecera.append(el("span", `color:${v("tinta2")};margin-right:2px;`, t("Capa")), ...botonesCapa, el("span", "width:8px;"));
  for (const [k, nombre, armar] of CARPETAS) {
    const b = boton(t(nombre), () => ponerCarpeta(k));
    b.style.padding = "1px 4px";
    botonesCarpeta[k] = { b, armar };
    cabecera.append(b);
  }
  for (const b of botonesCapa) b.textContent = b.textContent.replace(/^.* (\d)$/, "$1");
  for (const b of botonesCapa) b.style.padding = "1px 5px";
  const ponerCarpeta = (k) => {
    carpeta = k;
    const c = botonesCarpeta[k];
    if (!contenidos[k] || ["filtro", "volumen", "altura"].includes(k)) contenidos[k] = c.armar();
    paginas.replaceChildren(...contenidos[k]);
    paginas.scrollTop = 0;
    for (const [kk, x] of Object.entries(botonesCarpeta)) {
      x.b.style.fontWeight = kk === carpeta ? "bold" : "";
      x.b.style.background = kk === carpeta ? v("acento") : v("pantalla");
    }
  };
  ponerCarpeta("fuente");
  caja.append(filaPresets, cabecera, paginas);
  let C = coloresDe(caja);
  const pintarTeclado = () => {
    const g = tec.g;
    g.fillStyle = C.pantalla;
    g.fillRect(0, 0, 536, 52);
    inst.zonas.forEach((z, i) => {
      const x0 = xNota(Math.max(NOTA_BAJA, z.baja));
      const x1 = xNota(Math.min(NOTA_ALTA, z.alta) + 1);
      if (x1 <= x0) return;
      g.fillStyle = C.acento;
      g.globalAlpha = i === zSel ? 0.9 : 0.4;
      g.fillRect(x0 + 0.5, 1, x1 - x0 - 1, 14);
      g.globalAlpha = 1;
      if (z.raiz >= NOTA_BAJA && z.raiz <= NOTA_ALTA) {
        g.fillStyle = C.tinta;
        g.fillRect(xNota(z.raiz) + anchoTecla / 2 - 1, 3, 2, 10);
      }
    });
    for (let n = NOTA_BAJA; n <= NOTA_ALTA; n++) {
      g.fillStyle = negra(n) ? C.tinta2 : C.fondo;
      g.fillRect(xNota(n) + 0.5, 18, anchoTecla - 1, negra(n) ? 22 : 33);
    }
    g.fillStyle = C.tinta2;
    g.font = "9px system-ui, sans-serif";
    g.textAlign = "left";
    for (let n = 36; n <= NOTA_ALTA; n += 12) {
      const ultimo = xNota(n) + 24 > 536;
      g.textAlign = ultimo ? "right" : "left";
      g.fillText(nombreNota(n), ultimo ? 535 : xNota(n) + 1, 50);
    }
  };
  const pintarOnda = () => {
    const g = onda.g;
    g.fillStyle = C.pantalla;
    g.fillRect(0, 0, 536, 110);
    g.strokeStyle = C.borde;
    g.strokeRect(0.5, 0.5, 535, 109);
    const c = capa();
    const mu = c && nodo.muestras[c.m];
    g.fillStyle = C.tinta2;
    g.font = "11px system-ui, sans-serif";
    g.textAlign = "center";
    if (!zona()) {
      g.fillText(t("Sin zonas: crear una de piano o de bater\xEDa"), 268, 58);
      return;
    }
    if (c && c.osc) {
      const forma = Math.round(Number(c.osc.forma) || 0);
      const w = (Number(c.osc.ancho) || 50) / 100;
      const ciclo = forma === 4 ? trazo || N.cicloDibujado(c.osc, 268) : null;
      const y = (ph) => ciclo ? ciclo[Math.min(ciclo.length - 1, Math.floor(ph * ciclo.length))] : forma === 0 ? Math.sin(2 * Math.PI * ph) : forma === 1 ? 1 - 4 * Math.abs(ph - 0.5) : forma === 2 ? 2 * ph - 1 : ph < w ? 1 : -1;
      g.strokeStyle = C.tinta;
      g.lineWidth = 1.5;
      g.beginPath();
      for (let x = 0; x <= 536; x++) {
        const ph = (x / 268 % 1 + 1) % 1;
        const yy = 55 - y(ph) * 40;
        if (x === 0) g.moveTo(x, yy);
        else g.lineTo(x, yy);
      }
      g.stroke();
      const vv = vivo && vivo[cSel];
      const fl = forma === 4 && !trazo ? filaDe(c) : null;
      if (fl && vv && vv.po >= 0) {
        const Wf = fl.length - 1;
        const pp = vv.po * Wf;
        const i0 = Math.min(Wf - 1, Math.floor(pp));
        const m = pp - i0;
        const cicloDe = (i) => N.cicloDibujado(i === cualDe(c) ? c.osc : { forma: 4, ...fl[i] }, 268);
        const a0 = cicloDe(i0);
        const a1 = cicloDe(i0 + 1);
        g.strokeStyle = C.acento;
        g.beginPath();
        for (let x = 0; x <= 536; x++) {
          const k = Math.min(267, Math.floor((x / 268 % 1 + 1) % 1 * 268));
          const yy = 55 - (a0[k] + (a1[k] - a0[k]) * m) * 40;
          if (x === 0) g.moveTo(x, yy);
          else g.lineTo(x, yy);
        }
        g.stroke();
      }
      g.lineWidth = 1;
      return;
    }
    if (!mu) {
      g.fillText(t("Sin audio: abrir un archivo o pegar una direcci\xF3n"), 268, 58);
      return;
    }
    if (mu.estado !== "lista") {
      g.fillText(mu.estado === "error" ? t("no se pudo abrir") : t("bajando\u2026"), 268, 58);
      return;
    }
    const dur = mu.dur;
    const P = mu.picos.length / 2;
    const pintarForma = () => {
      g.fillStyle = C.tinta;
      for (let x = 0; x < 536; x++) {
        const k = Math.min(P - 1, Math.floor(x / 536 * P));
        const lo = mu.picos[2 * k];
        const hi = mu.picos[2 * k + 1];
        g.fillRect(x, 55 - hi * 50, 1, Math.max(1, (hi - lo) * 50));
      }
    };
    if (enTajadas()) {
      const cs = cortesDe(c);
      const xf2 = xDe(marcaDe(c, "fin", dur), dur);
      const baja = zona().baja;
      cs.forEach((s, i) => {
        const a = xDe(s, dur);
        const b = i + 1 < cs.length ? xDe(cs[i + 1], dur) : xf2;
        if (i % 2 === 0) {
          g.fillStyle = C.acento;
          g.globalAlpha = 0.13;
          g.fillRect(a, 1, Math.max(0, b - a), 108);
          g.globalAlpha = 1;
        }
      });
      pintarForma();
      g.fillStyle = C.pantalla;
      g.globalAlpha = 0.6;
      g.fillRect(0, 1, cs.length ? xDe(cs[0], dur) : 0, 108);
      g.fillRect(xf2, 1, 536 - xf2, 108);
      g.globalAlpha = 1;
      g.font = "9px system-ui, sans-serif";
      cs.forEach((s, i) => {
        const x2 = Math.round(xDe(s, dur)) + 0.5;
        g.strokeStyle = C.acento;
        g.lineWidth = tomada === `c${i}` ? 2 : 1;
        g.beginPath();
        g.moveTo(x2, 1);
        g.lineTo(x2, 109);
        g.stroke();
        g.lineWidth = 1;
        g.fillStyle = C.acento;
        g.textAlign = "left";
        if (cs.length <= 32 || i % 2 === 0) g.fillText(nombreNota(baja + i), Math.min(x2 + 2, 520), 10);
      });
      const x = Math.round(xf2) + 0.5;
      g.strokeStyle = C.tinta;
      g.lineWidth = tomada === "fin" ? 2 : 1;
      g.beginPath();
      g.moveTo(x, 1);
      g.lineTo(x, 109);
      g.stroke();
      g.lineWidth = 1;
      return;
    }
    if (c.loop) {
      const a = xDe(marcaDe(c, "lIni", dur), dur);
      const b = xDe(marcaDe(c, "lFin", dur), dur);
      g.fillStyle = C.acento;
      g.globalAlpha = 0.15;
      g.fillRect(a, 1, b - a, 108);
      g.globalAlpha = 1;
    }
    pintarForma();
    g.fillStyle = C.pantalla;
    g.globalAlpha = 0.6;
    g.fillRect(0, 1, xDe(marcaDe(c, "ini", dur), dur), 108);
    const xf = xDe(marcaDe(c, "fin", dur), dur);
    g.fillRect(xf, 1, 536 - xf, 108);
    g.globalAlpha = 1;
    const rotulos = { ini: "\u25B8", lIni: "[", lFin: "]", fin: "\u25C2" };
    for (const k of MARCAS) {
      if ((k === "lIni" || k === "lFin") && !c.loop) continue;
      const x = Math.round(xDe(marcaDe(c, k, dur), dur)) + 0.5;
      g.strokeStyle = k === "ini" || k === "fin" ? C.tinta : C.acento;
      g.lineWidth = tomada === k ? 2 : 1;
      g.beginPath();
      g.moveTo(x, 1);
      g.lineTo(x, 109);
      g.stroke();
      g.lineWidth = 1;
      g.fillStyle = g.strokeStyle;
      g.textAlign = "center";
      g.fillText(rotulos[k], entre(x, 6, 530), 12);
    }
  };
  const asegurarCortes = () => {
    const z = zona();
    const c = capa();
    if (!z || !z.tajadas || !c || !c.m || Array.isArray(c.cortes) || !durDe()) return false;
    c.cortes = nodo.detectarGolpes(c.m, z.sens === void 0 ? 50 : z.sens).map((x) => Math.round(x * 1e4) / 1e4);
    if (!c.cortes.length) c.cortes = [0];
    ajustarTajadas(z);
    return true;
  };
  const pintarTodo = () => {
    if (asegurarCortes()) {
      guardar();
      return pintarTodo();
    }
    const z = zona();
    const taj = !!(z && z.tajadas);
    titZona.textContent = z ? `${t("Zona")} ${zSel + 1}/${inst.zonas.length}${taj ? ` \xB7 ${t("Tajadas")}` : ""}` : t("Zonas");
    for (const x of [cBaja, cAlta, cRaiz, iGolpe]) x.el.style.opacity = z ? "" : "0.4";
    for (const x of [cAlta, cRaiz, iGolpe, iLoop, { el: altCaja }]) {
      x.el.style.opacity = taj || !z ? "0.4" : "";
      x.el.style.pointerEvents = taj ? "none" : "";
    }
    filaTajadas.style.display = taj ? "flex" : "none";
    if (taj) pSens.poner(z.sens === void 0 ? 50 : z.sens);
    if (z) {
      cBaja.poner(z.baja);
      cAlta.poner(z.alta);
      cRaiz.poner(z.raiz);
      iGolpe.poner(!!z.golpe);
    }
    botonesCapa.forEach((b, k) => {
      b.style.fontWeight = k === cSel ? "bold" : "";
      b.style.background = z && z.capas[k] ? k === cSel ? v("acento") : v("pantalla") : "transparent";
    });
    const c = capa();
    const mu = c && nodo.muestras[c.m];
    const esOsc = !!(c && c.osc);
    nombreAudio.textContent = esOsc ? "" : mu ? `${mu.nombre}${mu.url ? "" : ` (${t("no queda guardado")})`}` : "";
    selFuente.poner(esOsc ? 1 : 0);
    selFuente.el.style.display = c ? "" : "none";
    botonAbrir.style.display = esOsc ? "none" : "";
    if (elegirDeAnfitrion) botonPz.style.display = esOsc ? "none" : "";
    filaDir.style.display = esOsc ? "none" : "flex";
    ayuda.style.display = esOsc ? "none" : "";
    oscCaja.style.display = esOsc ? "inline-flex" : "none";
    for (const x of [iLoop.el, altCaja]) x.style.display = esOsc ? "none" : "inline-flex";
    if (esOsc) {
      selForma.poner(Math.round(Number(c.osc.forma) || 0));
      pAncho.poner(Number(c.osc.ancho) || 50);
      pAncho.el.style.opacity = Math.round(Number(c.osc.forma) || 0) === 3 ? "" : "0.4";
    }
    marcoArm.style.display = esDibujada(c) ? "" : "none";
    onda.c.style.cursor = esDibujada(c) ? "crosshair" : "";
    if (esDibujada(c)) {
      selCuantos.poner(CUANTOS.indexOf(armDe(c).n));
      pintarOndas();
      pintarBarras();
    }
    if (c) {
      iLoop.poner(!!c.loop);
      const alt = Array.isArray(c.alt) ? c.alt : [true, true, true];
      iAlt.forEach((x, k) => x.poner(alt[k] !== false));
      pGan.poner(Number(c.gan) || 0);
      pPan.poner(Number(c.pan) || 0);
      pAfin.poner(Number(c.afinar) || 0);
    }
    pintarTeclado();
    pintarOnda();
    pintarEstirar();
    moldeado.ponerCapa(cSel + 1);
    pintarMacros();
  };
  pintarTodo();
  const quitarVivo = typeof nodo.alVivo === "function" ? nodo.alVivo((x) => {
    vivo = x || null;
    moldeado.ponerVivo(vivo);
    if (carpeta === "fuente" && esDibujada()) pintarOnda();
  }) : () => {
  };
  const quitar = nodo.alCambiar(() => {
    if (!tomada) {
      inst = copia(nodo.inst);
      if (zSel >= inst.zonas.length) zSel = inst.zonas.length - 1;
      if (zSel < 0 && inst.zonas.length) zSel = 0;
      const z = zona();
      if (z && cSel >= z.capas.length) cSel = 0;
    }
    pintarTodo();
  });
  let vigente = true;
  const reloj = setInterval(() => {
    if (!vigente) return;
    const antes = JSON.stringify(C);
    C = coloresDe(caja);
    if (JSON.stringify(C) !== antes) {
      pintarTeclado();
      pintarOnda();
      moldeado.pintar();
    }
    void nodo.getParameterValues(false).then((vals) => {
      if (!vals || !vigente) return;
      for (const p of N.PARAMS) {
        const c = generales[p.id];
        if (c && vals[p.id] && !c.agarrada()) c.poner(Number(vals[p.id].value));
      }
      moldeado.ponerValores(vals);
    });
    if (!caja.isConnected && visto) soltar();
    if (caja.isConnected) visto = true;
  }, 500);
  let visto = false;
  const soltar = () => {
    if (!vigente) return;
    vigente = false;
    clearInterval(reloj);
    quitar();
    quitarVivo();
  };
  caja._pzSoltar = soltar;
  return caja;
}

// wirwir/estirar.js
function estirador() {
  const N2 = 2048;
  const HS = 512;
  function fft(re, im, inv) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let b = n >> 1;
      for (; j & b; b >>= 1) j ^= b;
      j ^= b;
      if (i < j) {
        let t2 = re[i];
        re[i] = re[j];
        re[j] = t2;
        t2 = im[i];
        im[i] = im[j];
        im[j] = t2;
      }
    }
    for (let largo = 2; largo <= n; largo <<= 1) {
      const ang = (inv ? 2 : -2) * Math.PI / largo;
      const wr = Math.cos(ang);
      const wi = Math.sin(ang);
      const mitad = largo >> 1;
      for (let i = 0; i < n; i += largo) {
        let cr = 1;
        let ci = 0;
        for (let k = 0; k < mitad; k++) {
          const a = i + k;
          const b = a + mitad;
          const tr = re[b] * cr - im[b] * ci;
          const ti = re[b] * ci + im[b] * cr;
          re[b] = re[a] - tr;
          im[b] = im[a] - ti;
          re[a] += tr;
          im[a] += ti;
          const nr = cr * wr - ci * wi;
          ci = cr * wi + ci * wr;
          cr = nr;
        }
      }
    }
  }
  const envolver = (x) => x - 2 * Math.PI * Math.round(x / (2 * Math.PI));
  function estirarTramos2(canales, tramos) {
    const ts = tramos.map((t2) => ({ a: t2.a, b: Math.max(t2.a, t2.b), f: Math.max(0.125, Math.min(8, Number(t2.f) || 1)) }));
    const bordes = [0];
    for (const t2 of ts) bordes.push(bordes[bordes.length - 1] + (t2.b - t2.a) * t2.f);
    const largo = Math.max(1, Math.round(bordes[bordes.length - 1]));
    if (!ts.length) return { canales: canales.map(() => new Float32Array(1)), bordes: [0] };
    const original = (s) => {
      for (let i = 0; i < ts.length; i++) if (s < bordes[i + 1] || i === ts.length - 1) return ts[i].a + Math.min(ts[i].b - ts[i].a, (s - bordes[i]) / ts[i].f);
      return ts[ts.length - 1].b;
    };
    const ventana = new Float64Array(N2);
    for (let i = 0; i < N2; i++) ventana[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N2);
    const B = N2 / 2 + 1;
    const omega = new Float64Array(B);
    for (let k = 0; k < B; k++) omega[k] = 2 * Math.PI * k / N2;
    const cuadros = Math.ceil((largo + N2) / HS) + 1;
    const sal = canales.map(() => new Float32Array(largo + N2));
    const peso = new Float64Array(largo + N2);
    for (let q = 0; q < cuadros; q++) {
      const t2 = q * HS - N2 / 2;
      for (let i = 0; i < N2; i++) {
        const j = t2 + i;
        if (j >= 0 && j < peso.length) peso[j] += ventana[i] * ventana[i];
      }
    }
    const re = new Float64Array(N2);
    const im = new Float64Array(N2);
    const mag = new Float64Array(B);
    const fase = new Float64Array(B);
    const faseAntes = new Float64Array(B);
    const faseSal = new Float64Array(B);
    const pico = new Int32Array(B);
    for (let c = 0; c < canales.length; c++) {
      const x = canales[c];
      const o = sal[c];
      let posAntes = 0;
      for (let q = 0; q < cuadros; q++) {
        const t2 = q * HS - N2 / 2;
        const centro = original(Math.max(0, Math.min(largo, t2 + N2 / 2)));
        const pos = Math.round(centro - N2 / 2);
        for (let i = 0; i < N2; i++) {
          const j = pos + i;
          re[i] = (j >= 0 && j < x.length ? x[j] : 0) * ventana[i];
          im[i] = 0;
        }
        fft(re, im, false);
        for (let k = 0; k < B; k++) {
          mag[k] = Math.hypot(re[k], im[k]);
          fase[k] = Math.atan2(im[k], re[k]);
        }
        if (q === 0) {
          for (let k = 0; k < B; k++) faseSal[k] = fase[k];
        } else {
          const ha = pos - posAntes;
          const esPico = [];
          for (let k = 0; k < B; k++) {
            const m = mag[k];
            if ((k < 1 || m > mag[k - 1]) && (k < 2 || m > mag[k - 2]) && (k + 1 >= B || m >= mag[k + 1]) && (k + 2 >= B || m >= mag[k + 2])) esPico.push(k);
          }
          if (!esPico.length) esPico.push(0);
          let p = 0;
          for (let k = 0; k < B; k++) {
            while (p + 1 < esPico.length && Math.abs(esPico[p + 1] - k) < Math.abs(esPico[p] - k)) p++;
            pico[k] = esPico[p];
          }
          const avance = new Float64Array(B);
          for (const k of esPico) {
            const d = ha > 0 ? envolver(fase[k] - faseAntes[k] - omega[k] * ha) : 0;
            const frec = omega[k] + (ha > 0 ? d / ha : 0);
            avance[k] = faseSal[k] + frec * HS;
          }
          for (let k = 0; k < B; k++) {
            const pk = pico[k];
            faseSal[k] = avance[pk] + (fase[k] - fase[pk]);
          }
        }
        for (let k = 0; k < B; k++) faseAntes[k] = fase[k];
        posAntes = pos;
        for (let k = 0; k < B; k++) {
          re[k] = mag[k] * Math.cos(faseSal[k]);
          im[k] = mag[k] * Math.sin(faseSal[k]);
        }
        for (let k = B; k < N2; k++) {
          re[k] = re[N2 - k];
          im[k] = -im[N2 - k];
        }
        fft(re, im, true);
        for (let i = 0; i < N2; i++) {
          const j = t2 + i;
          if (j >= 0 && j < o.length) o[j] += re[i] / N2 * ventana[i];
        }
      }
      for (let j = 0; j < o.length; j++) o[j] = peso[j] > 1e-3 ? o[j] / peso[j] : 0;
    }
    return { canales: sal.map((o) => o.slice(0, largo)), bordes: bordes.map((b) => Math.round(b)) };
  }
  return { estirarTramos: estirarTramos2 };
}
var estirarTramos = (canales, tramos) => estirador().estirarTramos(canales, tramos);
function segundosDe(est, bpm) {
  if (!est || !(Number(est.v) > 0)) return 0;
  if (est.u === "t") return Number(est.v) * 60 / Math.max(1, Number(bpm) || 120);
  return Number(est.v) / 1e3;
}

// wirwir/index.js
var mandados = /* @__PURE__ */ new WeakMap();
var PICOS = 1500;
var cuenta = 0;
var nuevoId = () => `m${Date.now().toString(36)}${(cuenta++).toString(36)}`;
var NodoWirwir = class extends WamNode {
  async getParameterInfo(...ids) {
    return traducirInfo(await super.getParameterInfo(...ids));
  }
  static addModules(contexto, moduleId) {
    let p = mandados.get(contexto);
    if (!p) {
      p = (async () => {
        await super.addModules(contexto, moduleId);
        await mandarConFunciones(contexto.audioWorklet, procesadorWirwir, moduleId, nucleoWirwir, osciladorWirwir, filtroZWirwir, efectosWirwir);
      })();
      mandados.set(contexto, p);
      p.catch(() => mandados.delete(contexto));
    }
    return p;
  }
  constructor(modulo) {
    super(modulo, {
      numberOfInputs: 0,
      numberOfOutputs: 1,
      outputChannelCount: [2]
    });
    this.inst = { zonas: [] };
    this.muestras = {};
    this._oyentes = /* @__PURE__ */ new Set();
    this._oyentesVivo = /* @__PURE__ */ new Set();
    this._audios = {};
    this.bpm = 120;
    this._estirados = /* @__PURE__ */ new Map();
    this._necesarias = /* @__PURE__ */ new Set();
    this._cola = [];
    this._enCurso = null;
    this._reloj = 0;
  }
  // Lo que manda el hilo de audio: el tempo del anfitrión.
  _onMessage(message) {
    const d = message && message.data;
    if (d && d.pz === "vivo") {
      this.vivo = d.v;
      for (const f of this._oyentesVivo) {
        try {
          f(d.v);
        } catch (e) {
        }
      }
      return;
    }
    if (d && d.pz === "tempo") {
      this.bpm = Number(d.bpm) || 120;
      this._mandarInst();
      this._avisar();
      return;
    }
    return super._onMessage(message);
  }
  // Quien dibuja se entera de los cambios (el instrumento, una muestra que terminó de bajar).
  alCambiar(f) {
    this._oyentes.add(f);
    return () => this._oyentes.delete(f);
  }
  // Lo que suena en vivo (2026-11-30): la carátula se anota y el hilo de audio empieza a mandarlo;
  // cuando no queda nadie anotado, deja de mandarlo.
  alVivo(f) {
    this._oyentesVivo.add(f);
    if (this._oyentesVivo.size === 1) this.port.postMessage({ pz: "vivo", si: true });
    return () => {
      if (!this._oyentesVivo.delete(f)) return;
      if (!this._oyentesVivo.size) this.port.postMessage({ pz: "vivo", si: false });
    };
  }
  _avisar() {
    for (const f of this._oyentes) {
      try {
        f();
      } catch (e) {
      }
    }
  }
  ponerInstrumento(inst) {
    this.inst = inst && Array.isArray(inst.zonas) ? inst : { zonas: [] };
    this._mandarInst();
    this._avisar();
  }
  // EL INSTRUMENTO QUE SUENA: el mismo, pero con cada capa que se estira al tempo cambiada por su
  // muestra estirada (y sus marcas, a lo estirado), y, si además sigue la altura de la nota, con
  // una versión estirada por cada nota (`var`), para que el largo no cambie con la altura (JP:
  // «mantener el pitch y el largo»). Estirar pesa: se hace en un Worker (o, si la página no lo
  // deja, aquí mismo, de a uno), y mientras tanto suena lo que ya está.
  _mandarInst() {
    this._enviarInst(this._resolver());
  }
  _enviarInst(inst) {
    if (this._destroyed) return;
    this.port.postMessage({ pz: "inst", inst });
    for (const [llave, x] of this._estirados) {
      if (this._necesarias.has(llave)) continue;
      this._estirados.delete(llave);
      this.port.postMessage({ pz: "quitar", m: x.id });
    }
  }
  _resolver() {
    const necesarias = /* @__PURE__ */ new Set();
    const pedidos = [];
    const zonas = this.inst.zonas.map((z) => ({ ...z, capas: (z.capas || []).map((c) => this._estirarCapa(z, c, necesarias, pedidos)) }));
    this._necesarias = necesarias;
    pedidos.sort((a, b) => a.orden - b.orden);
    this._cola = pedidos.filter((x) => !this._estirados.has(x.llave));
    this._seguir();
    return { zonas };
  }
  // Las partes de una capa como tramos del audio: [desde, hasta, ajuste, sigue la nota].
  _partes(z, c, dur) {
    const num = (x, d) => x === void 0 || x === null ? d : Math.max(0, Math.min(dur, Number(x) || 0));
    const fin = num(c.fin, dur);
    const alt = Array.isArray(c.alt) ? c.alt : [];
    if (z.tajadas) {
      const cs = Array.isArray(c.cortes) && c.cortes.length ? c.cortes : [0];
      return [[cs[0], fin, c.est[0], false]];
    }
    const ini = num(c.ini, 0);
    if (!c.loop) return [[ini, fin, c.est[0], alt[1] !== false]];
    const lIni = Math.max(ini, num(c.lIni, ini));
    const lFin = Math.min(fin, Math.max(lIni, num(c.lFin, fin)));
    return [
      [ini, lIni, c.est[0], alt[0] !== false],
      [lIni, lFin, c.est[1], alt[1] !== false],
      [lFin, fin, c.est[2], alt[2] !== false]
    ];
  }
  // Las marcas de una capa sobre lo estirado.
  _marcas(z, c, partes, x, fm, f0) {
    const s = (k) => x.bordes[k] / fm;
    if (z.tajadas) return { m: x.id, cortes: (c.cortes && c.cortes.length ? c.cortes : [0]).map((k) => Math.max(0, (k - partes[0][0]) * f0)), fin: s(1) };
    if (c.loop) return { m: x.id, ini: 0, lIni: s(1), lFin: s(2), fin: s(3) };
    return { m: x.id, ini: 0, lIni: void 0, lFin: void 0, fin: s(1) };
  }
  _estirarCapa(z, c, necesarias, pedidos) {
    const au = c && !c.osc && this._audios[c.m];
    if (!au || !Array.isArray(c.est)) return c;
    const fm = au.fm;
    const partes = this._partes(z, c, au.canales[0].length / fm);
    const base = partes.map(([a, b, e]) => {
      const s = segundosDe(e, this.bpm);
      return { a: Math.round(a * fm), b: Math.round(b * fm), f: s > 0 && b > a ? Math.round(s / (b - a) * 1e4) / 1e4 : 1 };
    });
    if (base.every((t2) => t2.f === 1)) return c;
    const pedir = (tramos, orden) => {
      const llave = `${c.m}|${tramos.map((t2) => `${t2.a},${t2.b},${t2.f}`).join("|")}`;
      necesarias.add(llave);
      const x = this._estirados.get(llave);
      if (!x) pedidos.push({ llave, m: c.m, au, tramos, orden });
      return x || null;
    };
    const xb = pedir(base, 0);
    const sale = xb ? { ...c, ...this._marcas(z, c, partes, xb, fm, base[0].f) } : { ...c };
    const conNota = !z.tajadas && partes.some(([, , e, sigue], k) => sigue && base[k].f !== 1);
    if (conNota) {
      const raiz = Number(z.raiz) || 60;
      const vars = {};
      for (let n = Math.max(z.baja, raiz - 24); n <= Math.min(z.alta, raiz + 24); n++) {
        const r = Math.pow(2, (n - raiz + (Number(c.afinar) || 0)) / 12);
        if (Math.abs(r - 1) < 1e-3) continue;
        const tramos = base.map((t2, k) => partes[k][3] && t2.f !== 1 ? { ...t2, f: Math.round(t2.f * r * 1e4) / 1e4 } : t2);
        const x = pedir(tramos, 1 + Math.abs(n - raiz));
        if (x) vars[n] = this._marcas(z, c, partes, x, fm, tramos[0].f);
      }
      sale.var = vars;
    }
    return sale;
  }
  // El Worker que estira (una vez por nodo); null si la página no deja crearlo.
  _trabajador() {
    if (this._worker !== void 0) return this._worker;
    try {
      const src = `const E = (${estirador.toString()})();
onmessage = (ev) => { const r = E.estirarTramos(ev.data.canales, ev.data.tramos); postMessage({ canales: r.canales, bordes: r.bordes }, r.canales.map((k) => k.buffer)); };`;
      this._worker = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
    } catch (e) {
      this._worker = null;
    }
    return this._worker;
  }
  // Estirar lo que sigue en la cola, de a uno.
  _seguir() {
    if (this._enCurso || this._destroyed) return;
    let p = this._cola.shift();
    while (p && (!this._necesarias.has(p.llave) || this._estirados.has(p.llave))) p = this._cola.shift();
    if (!p) return;
    this._enCurso = p.llave;
    const a = p.tramos[0].a;
    const b = p.tramos[p.tramos.length - 1].b;
    const canales = p.au.canales.map((k) => k.slice(a, b));
    const tramos = p.tramos.map((t2) => ({ a: t2.a - a, b: t2.b - a, f: t2.f }));
    const listo = (r) => {
      this._enCurso = null;
      if (this._destroyed) return;
      const x = { id: `${p.m}~${(cuenta++).toString(36)}`, bordes: r.bordes };
      this._estirados.set(p.llave, x);
      this.port.postMessage({ pz: "muestra", m: x.id, canales: r.canales, fm: p.au.fm }, r.canales.map((k) => k.buffer));
      clearTimeout(this._reloj);
      this._reloj = setTimeout(() => this._enviarInst(this._resolver()), 60);
      this._seguir();
    };
    const aqui = () => setTimeout(() => listo(estirarTramos(canales, tramos)), 0);
    const w = this._trabajador();
    if (!w) {
      aqui();
      return;
    }
    w.onmessage = (ev) => listo(ev.data);
    w.onerror = () => {
      this._worker = null;
      aqui();
    };
    try {
      w.postMessage({ canales, tramos });
    } catch (e) {
      this._worker = null;
      aqui();
    }
  }
  destroy() {
    if (this._worker) this._worker.terminate();
    super.destroy();
  }
  // Una muestra desde una dirección web (queda en el estado) o desde un archivo (no queda).
  async cargarDireccion(url, nombre, m = nuevoId()) {
    this.muestras[m] = { url, nombre: nombre || decodeURIComponent(String(url).split("/").pop() || "audio"), estado: "bajando" };
    this._avisar();
    try {
      const r = await fetch(new URL(url, import.meta.url));
      if (!r.ok) throw new Error(String(r.status));
      await this._decodificar(m, await r.arrayBuffer());
    } catch (e) {
      this.muestras[m].estado = "error";
      this._avisar();
    }
    return m;
  }
  async cargarArchivo(archivo, m = nuevoId()) {
    this.muestras[m] = { url: null, nombre: archivo.name, estado: "bajando" };
    this._avisar();
    try {
      await this._decodificar(m, await archivo.arrayBuffer());
    } catch (e) {
      this.muestras[m].estado = "error";
      this._avisar();
    }
    return m;
  }
  async _decodificar(m, datos) {
    const b = await this.context.decodeAudioData(datos);
    const canales = [];
    for (let c = 0; c < Math.min(2, b.numberOfChannels); c++) canales.push(b.getChannelData(c).slice());
    const picos = new Float32Array(PICOS * 2);
    const n = canales[0].length;
    for (let k = 0; k < PICOS; k++) {
      let lo = 0;
      let hi = 0;
      const a = Math.floor(k * n / PICOS);
      const z = Math.max(a + 1, Math.floor((k + 1) * n / PICOS));
      for (let i = a; i < z && i < n; i++) {
        for (const ch of canales) {
          const x = ch[i];
          if (x < lo) lo = x;
          if (x > hi) hi = x;
        }
      }
      picos[2 * k] = lo;
      picos[2 * k + 1] = hi;
    }
    const en = energias(canales, b.sampleRate);
    Object.assign(this.muestras[m], { estado: "lista", dur: b.duration, picos, en });
    this._audios[m] = { canales, fm: b.sampleRate };
    const copia2 = canales.map((c) => c.slice());
    if (!this._destroyed) this.port.postMessage({ pz: "muestra", m, canales: copia2, fm: b.sampleRate }, copia2.map((c) => c.buffer));
    this._mandarInst();
    this._avisar();
  }
  // Dónde empiezan los golpes de una muestra (segundos); `sens` 0…100.
  detectarGolpes(m, sens) {
    const mu = this.muestras[m];
    return mu && mu.en ? golpes(mu.en, sens) : [];
  }
  // Tocar una nota desde la carátula (para oír una tajada).
  tocar(nota) {
    const t0 = this.context.currentTime;
    this.scheduleEvents({ type: "wam-midi", time: t0, data: { bytes: [144, nota, 100] } }, { type: "wam-midi", time: t0 + 0.05, data: { bytes: [128, nota, 0] } });
  }
  quitarMuestra(m) {
    delete this.muestras[m];
    delete this._audios[m];
    if (!this._destroyed) this.port.postMessage({ pz: "quitar", m });
    this._avisar();
  }
  async getState() {
    const s = await super.getState() || {};
    const muestras = {};
    for (const [m, x] of Object.entries(this.muestras)) if (x.url) muestras[m] = { url: x.url, nombre: x.nombre };
    return { ...s, inst: this.inst, muestras };
  }
  async setState(estado) {
    await super.setState(estado);
    if (!estado || typeof estado !== "object") return;
    if (estado.inst) this.ponerInstrumento(estado.inst);
    const pedidas = estado.muestras && typeof estado.muestras === "object" ? estado.muestras : {};
    for (const [m, x] of Object.entries(pedidas)) {
      if (!x || typeof x.url !== "string") continue;
      const ya = this.muestras[m];
      if (ya && ya.url === x.url && ya.estado !== "error") continue;
      void this.cargarDireccion(x.url, x.nombre, m);
    }
  }
};
var Wirwir = class extends WebAudioModule_default {
  async initialize(estado) {
    Object.assign(this._descriptor, descriptor_default);
    if (!this._audioNode) this.audioNode = await this.createAudioNode(estado);
    this.initialized = true;
    return this;
  }
  async createAudioNode(estado) {
    await NodoWirwir.addModules(this.audioContext, this.moduleId);
    const nodo = new NodoWirwir(this);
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
  NodoWirwir,
  Wirwir as default
};
