(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-CIRCUIT-ID u101)
(define-constant ERR-INVALID-PROOF u102)
(define-constant ERR-INVALID-PUBLIC-INPUTS u103)
(define-constant ERR-INVALID-VERIFICATION-KEY u104)
(define-constant ERR-CIRCUIT-ALREADY-EXISTS u105)
(define-constant ERR-CIRCUIT-NOT-FOUND u106)
(define-constant ERR-PROOF-ALREADY-SUBMITTED u107)
(define-constant ERR-INVALID-TIMESTAMP u108)
(define-constant ERR-AUTHORITY-NOT-VERIFIED u109)
(define-constant ERR-INVALID-SECTOR u110)
(define-constant ERR-INVALID-WASTE-TYPE u111)
(define-constant ERR-INVALID-REPORT-VALUE u112)
(define-constant ERR-INVALID-HASH u113)
(define-constant ERR-MAX-CIRCUITS-EXCEEDED u114)
(define-constant ERR-INVALID-PROOF-LENGTH u115)
(define-constant ERR-INVALID-KEY-LENGTH u116)
(define-constant ERR-INVALID-INPUT-LENGTH u117)
(define-constant ERR-VERIFICATION-FAILED u118)
(define-constant ERR-INVALID-STATUS u119)
(define-constant ERR-INVALID-UPDATED-PARAM u120)

(define-data-var next-circuit-id uint u0)
(define-data-var max-circuits uint u100)
(define-data-var registration-fee uint u500)
(define-data-var authority-contract (optional principal) none)

(define-map circuits
  uint
  {
    name: (string-utf8 100),
    verification-key: (buff 256),
    timestamp: uint,
    creator: principal,
    sector: (string-utf8 50),
    waste-type: (string-utf8 50),
    min-value: uint,
    max-value: uint,
    status: bool
  }
)

(define-map circuits-by-name
  (string-utf8 100)
  uint)

(define-map proofs
  { circuit-id: uint, submitter: principal }
  {
    proof: (buff 1024),
    public-inputs: (buff 512),
    timestamp: uint,
    verified: bool,
    report-hash: (buff 32)
  }
)

(define-map verification-results
  { circuit-id: uint, submitter: principal }
  bool)

(define-read-only (get-circuit (id uint))
  (map-get? circuits id)
)

(define-read-only (get-proof (circuit-id uint) (submitter principal))
  (map-get? proofs { circuit-id: circuit-id, submitter: submitter })
)

(define-read-only (get-verification-result (circuit-id uint) (submitter principal))
  (map-get? verification-results { circuit-id: circuit-id, submitter: submitter })
)

(define-read-only (is-circuit-registered (name (string-utf8 100)))
  (is-some (map-get? circuits-by-name name))
)

(define-private (validate-name (name (string-utf8 100)))
  (if (and (> (len name) u0) (<= (len name) u100))
      (ok true)
      (err ERR-INVALID-UPDATED-PARAM))
)

(define-private (validate-verification-key (key (buff 256)))
  (if (is-eq (len key) u256)
      (ok true)
      (err ERR-INVALID-KEY-LENGTH))
)

(define-private (validate-sector (sector (string-utf8 50)))
  (if (and (> (len sector) u0) (<= (len sector) u50))
      (ok true)
      (err ERR-INVALID-SECTOR))
)

(define-private (validate-waste-type (waste-type (string-utf8 50)))
  (if (and (> (len waste-type) u0) (<= (len waste-type) u50))
      (ok true)
      (err ERR-INVALID-WASTE-TYPE))
)

(define-private (validate-min-max-values (min uint) (max uint))
  (if (and (> min u0) (> max min))
      (ok true)
      (err ERR-INVALID-REPORT-VALUE))
)

(define-private (validate-proof (proof (buff 1024)))
  (if (and (> (len proof) u0) (<= (len proof) u1024))
      (ok true)
      (err ERR-INVALID-PROOF-LENGTH))
)

(define-private (validate-public-inputs (inputs (buff 512)))
  (if (and (> (len inputs) u0) (<= (len inputs) u512))
      (ok true)
      (err ERR-INVALID-INPUT-LENGTH))
)

(define-private (validate-report-hash (hash (buff 32)))
  (if (is-eq (len hash) u32)
      (ok true)
      (err ERR-INVALID-HASH))
)

(define-private (validate-timestamp (ts uint))
  (if (>= ts block-height)
      (ok true)
      (err ERR-INVALID-TIMESTAMP))
)

(define-private (mock-verify-zk-proof (proof (buff 1024)) (key (buff 256)) (inputs (buff 512)))
  (ok true)
)

(define-public (set-authority-contract (contract-principal principal))
  (begin
    (asserts! (is-none (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set authority-contract (some contract-principal))
    (ok true)
  )
)

(define-public (set-max-circuits (new-max uint))
  (begin
    (asserts! (> new-max u0) (err ERR-MAX-CIRCUITS-EXCEEDED))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set max-circuits new-max)
    (ok true)
  )
)

(define-public (set-registration-fee (new-fee uint))
  (begin
    (asserts! (>= new-fee u0) (err ERR-INVALID-UPDATED-PARAM))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set registration-fee new-fee)
    (ok true)
  )
)

(define-public (register-circuit
  (circuit-name (string-utf8 100))
  (verification-key (buff 256))
  (sector (string-utf8 50))
  (waste-type (string-utf8 50))
  (min-value uint)
  (max-value uint)
)
  (let (
        (next-id (var-get next-circuit-id))
        (current-max (var-get max-circuits))
        (authority (var-get authority-contract))
      )
    (asserts! (< next-id current-max) (err ERR-MAX-CIRCUITS-EXCEEDED))
    (try! (validate-name circuit-name))
    (try! (validate-verification-key verification-key))
    (try! (validate-sector sector))
    (try! (validate-waste-type waste-type))
    (try! (validate-min-max-values min-value max-value))
    (asserts! (is-none (map-get? circuits-by-name circuit-name)) (err ERR-CIRCUIT-ALREADY-EXISTS))
    (let ((authority-recipient (unwrap! authority (err ERR-AUTHORITY-NOT-VERIFIED))))
      (try! (stx-transfer? (var-get registration-fee) tx-sender authority-recipient))
    )
    (map-set circuits next-id
      {
        name: circuit-name,
        verification-key: verification-key,
        timestamp: block-height,
        creator: tx-sender,
        sector: sector,
        waste-type: waste-type,
        min-value: min-value,
        max-value: max-value,
        status: true
      }
    )
    (map-set circuits-by-name circuit-name next-id)
    (var-set next-circuit-id (+ next-id u1))
    (print { event: "circuit-registered", id: next-id })
    (ok next-id)
  )
)

(define-public (submit-and-verify-proof
  (circuit-id uint)
  (proof (buff 1024))
  (public-inputs (buff 512))
  (report-hash (buff 32))
)
  (let ((circuit (map-get? circuits circuit-id)))
    (match circuit
      c
        (begin
          (asserts! (get status c) (err ERR-INVALID-STATUS))
          (try! (validate-proof proof))
          (try! (validate-public-inputs public-inputs))
          (try! (validate-report-hash report-hash))
          (asserts! (is-none (map-get? proofs { circuit-id: circuit-id, submitter: tx-sender })) (err ERR-PROOF-ALREADY-SUBMITTED))
          (let ((key (get verification-key c)))
            (try! (mock-verify-zk-proof proof key public-inputs))
          )
          (map-set proofs { circuit-id: circuit-id, submitter: tx-sender }
            {
              proof: proof,
              public-inputs: public-inputs,
              timestamp: block-height,
              verified: true,
              report-hash: report-hash
            }
          )
          (map-set verification-results { circuit-id: circuit-id, submitter: tx-sender } true)
          (print { event: "proof-verified", circuit-id: circuit-id, submitter: tx-sender })
          (ok true)
        )
      (err ERR-CIRCUIT-NOT-FOUND)
    )
  )
)

(define-public (get-circuit-count)
  (ok (var-get next-circuit-id))
)

(define-public (check-circuit-existence (name (string-utf8 100)))
  (ok (is-circuit-registered name))
)