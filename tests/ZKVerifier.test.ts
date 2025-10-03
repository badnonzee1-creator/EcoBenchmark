import { describe, it, expect, beforeEach } from "vitest";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_CIRCUIT_ID = 101;
const ERR_INVALID_PROOF = 102;
const ERR_INVALID_PUBLIC_INPUTS = 103;
const ERR_INVALID_VERIFICATION_KEY = 104;
const ERR_CIRCUIT_ALREADY_EXISTS = 105;
const ERR_CIRCUIT_NOT_FOUND = 106;
const ERR_PROOF_ALREADY_SUBMITTED = 107;
const ERR_INVALID_TIMESTAMP = 108;
const ERR_AUTHORITY_NOT_VERIFIED = 109;
const ERR_INVALID_SECTOR = 110;
const ERR_INVALID_WASTE_TYPE = 111;
const ERR_INVALID_REPORT_VALUE = 112;
const ERR_INVALID_HASH = 113;
const ERR_MAX_CIRCUITS_EXCEEDED = 114;
const ERR_INVALID_PROOF_LENGTH = 115;
const ERR_INVALID_KEY_LENGTH = 116;
const ERR_INVALID_INPUT_LENGTH = 117;
const ERR_VERIFICATION_FAILED = 118;
const ERR_INVALID_STATUS = 119;
const ERR_INVALID_UPDATED_PARAM = 120;

interface Circuit {
  name: string;
  verificationKey: Buffer;
  timestamp: number;
  creator: string;
  sector: string;
  wasteType: string;
  minValue: number;
  maxValue: number;
  status: boolean;
}

interface Proof {
  proof: Buffer;
  publicInputs: Buffer;
  timestamp: number;
  verified: boolean;
  reportHash: Buffer;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class ZKVerifierContractMock {
  state: {
    nextCircuitId: number;
    maxCircuits: number;
    registrationFee: number;
    authorityContract: string | null;
    circuits: Map<number, Circuit>;
    circuitsByName: Map<string, number>;
    proofs: Map<string, Proof>;
    verificationResults: Map<string, boolean>;
  } = {
    nextCircuitId: 0,
    maxCircuits: 100,
    registrationFee: 500,
    authorityContract: null,
    circuits: new Map(),
    circuitsByName: new Map(),
    proofs: new Map(),
    verificationResults: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  stxTransfers: Array<{ amount: number; from: string; to: string | null }> = [];

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextCircuitId: 0,
      maxCircuits: 100,
      registrationFee: 500,
      authorityContract: null,
      circuits: new Map(),
      circuitsByName: new Map(),
      proofs: new Map(),
      verificationResults: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.stxTransfers = [];
  }

  setAuthorityContract(contractPrincipal: string): Result<boolean> {
    if (this.state.authorityContract !== null) {
      return { ok: false, value: false };
    }
    this.state.authorityContract = contractPrincipal;
    return { ok: true, value: true };
  }

  setMaxCircuits(newMax: number): Result<boolean> {
    if (newMax <= 0) return { ok: false, value: false };
    if (!this.state.authorityContract) return { ok: false, value: false };
    this.state.maxCircuits = newMax;
    return { ok: true, value: true };
  }

  setRegistrationFee(newFee: number): Result<boolean> {
    if (newFee < 0) return { ok: false, value: false };
    if (!this.state.authorityContract) return { ok: false, value: false };
    this.state.registrationFee = newFee;
    return { ok: true, value: true };
  }

  registerCircuit(
    name: string,
    verificationKey: Buffer,
    sector: string,
    wasteType: string,
    minValue: number,
    maxValue: number
  ): Result<number> {
    if (this.state.nextCircuitId >= this.state.maxCircuits) return { ok: false, value: ERR_MAX_CIRCUITS_EXCEEDED };
    if (!name || name.length > 100) return { ok: false, value: ERR_INVALID_UPDATED_PARAM };
    if (verificationKey.length !== 256) return { ok: false, value: ERR_INVALID_KEY_LENGTH };
    if (!sector || sector.length > 50) return { ok: false, value: ERR_INVALID_SECTOR };
    if (!wasteType || wasteType.length > 50) return { ok: false, value: ERR_INVALID_WASTE_TYPE };
    if (minValue <= 0 || maxValue <= minValue) return { ok: false, value: ERR_INVALID_REPORT_VALUE };
    if (this.state.circuitsByName.has(name)) return { ok: false, value: ERR_CIRCUIT_ALREADY_EXISTS };
    if (!this.state.authorityContract) return { ok: false, value: ERR_AUTHORITY_NOT_VERIFIED };

    this.stxTransfers.push({ amount: this.state.registrationFee, from: this.caller, to: this.state.authorityContract });

    const id = this.state.nextCircuitId;
    const circuit: Circuit = {
      name,
      verificationKey,
      timestamp: this.blockHeight,
      creator: this.caller,
      sector,
      wasteType,
      minValue,
      maxValue,
      status: true,
    };
    this.state.circuits.set(id, circuit);
    this.state.circuitsByName.set(name, id);
    this.state.nextCircuitId++;
    return { ok: true, value: id };
  }

  getCircuit(id: number): Circuit | null {
    return this.state.circuits.get(id) || null;
  }

  submitAndVerifyProof(
    circuitId: number,
    proof: Buffer,
    publicInputs: Buffer,
    reportHash: Buffer
  ): Result<boolean> {
    const circuit = this.state.circuits.get(circuitId);
    if (!circuit) return { ok: false, value: false };
    if (!circuit.status) return { ok: false, value: false };
    if (proof.length === 0 || proof.length > 1024) return { ok: false, value: false };
    if (publicInputs.length === 0 || publicInputs.length > 512) return { ok: false, value: false };
    if (reportHash.length !== 32) return { ok: false, value: false };
    const key = `${circuitId}-${this.caller}`;
    if (this.state.proofs.has(key)) return { ok: false, value: false };

    const verified = true;

    if (!verified) return { ok: false, value: false };

    const proofData: Proof = {
      proof,
      publicInputs,
      timestamp: this.blockHeight,
      verified,
      reportHash,
    };
    this.state.proofs.set(key, proofData);
    this.state.verificationResults.set(key, verified);
    return { ok: true, value: true };
  }

  getCircuitCount(): Result<number> {
    return { ok: true, value: this.state.nextCircuitId };
  }

  checkCircuitExistence(name: string): Result<boolean> {
    return { ok: true, value: this.state.circuitsByName.has(name) };
  }

  getProof(circuitId: number, submitter: string): Proof | null {
    const key = `${circuitId}-${submitter}`;
    return this.state.proofs.get(key) || null;
  }

  getVerificationResult(circuitId: number, submitter: string): boolean | null {
    const key = `${circuitId}-${submitter}`;
    return this.state.verificationResults.get(key) ?? null;
  }
}

describe("ZKVerifierContract", () => {
  let contract: ZKVerifierContractMock;

  beforeEach(() => {
    contract = new ZKVerifierContractMock();
    contract.reset();
  });

  it("registers a circuit successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const key = Buffer.alloc(256);
    const result = contract.registerCircuit(
      "WasteCircuit",
      key,
      "Tech",
      "Plastic",
      100,
      1000
    );
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);

    const circuit = contract.getCircuit(0);
    expect(circuit?.name).toBe("WasteCircuit");
    expect(circuit?.verificationKey).toEqual(key);
    expect(circuit?.sector).toBe("Tech");
    expect(circuit?.wasteType).toBe("Plastic");
    expect(circuit?.minValue).toBe(100);
    expect(circuit?.maxValue).toBe(1000);
    expect(contract.stxTransfers).toEqual([{ amount: 500, from: "ST1TEST", to: "ST2TEST" }]);
  });

  it("rejects duplicate circuit names", () => {
    contract.setAuthorityContract("ST2TEST");
    const key = Buffer.alloc(256);
    contract.registerCircuit(
      "WasteCircuit",
      key,
      "Tech",
      "Plastic",
      100,
      1000
    );
    const result = contract.registerCircuit(
      "WasteCircuit",
      key,
      "Finance",
      "Paper",
      200,
      2000
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_CIRCUIT_ALREADY_EXISTS);
  });

  it("rejects circuit registration without authority contract", () => {
    const key = Buffer.alloc(256);
    const result = contract.registerCircuit(
      "NoAuth",
      key,
      "Tech",
      "Plastic",
      100,
      1000
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_AUTHORITY_NOT_VERIFIED);
  });

  it("rejects invalid verification key length", () => {
    contract.setAuthorityContract("ST2TEST");
    const key = Buffer.alloc(255);
    const result = contract.registerCircuit(
      "InvalidKey",
      key,
      "Tech",
      "Plastic",
      100,
      1000
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_KEY_LENGTH);
  });

  it("rejects invalid min max values", () => {
    contract.setAuthorityContract("ST2TEST");
    const key = Buffer.alloc(256);
    const result = contract.registerCircuit(
      "InvalidValues",
      key,
      "Tech",
      "Plastic",
      0,
      1000
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_REPORT_VALUE);
  });

  it("submits and verifies proof successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const key = Buffer.alloc(256);
    contract.registerCircuit(
      "WasteCircuit",
      key,
      "Tech",
      "Plastic",
      100,
      1000
    );
    const proof = Buffer.alloc(1024);
    const inputs = Buffer.alloc(512);
    const hash = Buffer.alloc(32);
    const result = contract.submitAndVerifyProof(0, proof, inputs, hash);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const storedProof = contract.getProof(0, "ST1TEST");
    expect(storedProof?.proof).toEqual(proof);
    expect(storedProof?.publicInputs).toEqual(inputs);
    expect(storedProof?.reportHash).toEqual(hash);
    expect(storedProof?.verified).toBe(true);
    expect(contract.getVerificationResult(0, "ST1TEST")).toBe(true);
  });

  it("rejects proof submission for non-existent circuit", () => {
    const proof = Buffer.alloc(1024);
    const inputs = Buffer.alloc(512);
    const hash = Buffer.alloc(32);
    const result = contract.submitAndVerifyProof(99, proof, inputs, hash);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("rejects duplicate proof submission", () => {
    contract.setAuthorityContract("ST2TEST");
    const key = Buffer.alloc(256);
    contract.registerCircuit(
      "WasteCircuit",
      key,
      "Tech",
      "Plastic",
      100,
      1000
    );
    const proof = Buffer.alloc(1024);
    const inputs = Buffer.alloc(512);
    const hash = Buffer.alloc(32);
    contract.submitAndVerifyProof(0, proof, inputs, hash);
    const result = contract.submitAndVerifyProof(0, proof, inputs, hash);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("sets registration fee successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.setRegistrationFee(1000);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.registrationFee).toBe(1000);
  });

  it("rejects registration fee change without authority", () => {
    const result = contract.setRegistrationFee(1000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("returns correct circuit count", () => {
    contract.setAuthorityContract("ST2TEST");
    const key = Buffer.alloc(256);
    contract.registerCircuit(
      "Circuit1",
      key,
      "Tech",
      "Plastic",
      100,
      1000
    );
    contract.registerCircuit(
      "Circuit2",
      key,
      "Finance",
      "Paper",
      200,
      2000
    );
    const result = contract.getCircuitCount();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(2);
  });

  it("checks circuit existence correctly", () => {
    contract.setAuthorityContract("ST2TEST");
    const key = Buffer.alloc(256);
    contract.registerCircuit(
      "TestCircuit",
      key,
      "Tech",
      "Plastic",
      100,
      1000
    );
    const result = contract.checkCircuitExistence("TestCircuit");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const result2 = contract.checkCircuitExistence("NonExistent");
    expect(result2.ok).toBe(true);
    expect(result2.value).toBe(false);
  });

  it("rejects circuit registration with empty name", () => {
    contract.setAuthorityContract("ST2TEST");
    const key = Buffer.alloc(256);
    const result = contract.registerCircuit(
      "",
      key,
      "Tech",
      "Plastic",
      100,
      1000
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_UPDATED_PARAM);
  });

  it("rejects circuit registration with max circuits exceeded", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.state.maxCircuits = 1;
    const key = Buffer.alloc(256);
    contract.registerCircuit(
      "Circuit1",
      key,
      "Tech",
      "Plastic",
      100,
      1000
    );
    const result = contract.registerCircuit(
      "Circuit2",
      key,
      "Finance",
      "Paper",
      200,
      2000
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_CIRCUITS_EXCEEDED);
  });

  it("sets authority contract successfully", () => {
    const result = contract.setAuthorityContract("ST2TEST");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.authorityContract).toBe("ST2TEST");
  });
});