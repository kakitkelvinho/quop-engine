/**
 * All-zero matrix (like `np.zeros((rows, cols), dtype=complex)`).
 * @param {number} rows  non-negative integer
 * @param {number} cols  non-negative integer
 * @returns {Matrix}
 * @throws {RangeError} if rows or cols is not a non-negative integer
 */
export function zeros(rows: number, cols: number): Matrix;
/**
 * n×n identity matrix (like `np.eye(n)` / QuTiP `qeye(n)`).
 * @param {number} n  non-negative integer
 * @returns {Matrix}
 * @throws {RangeError} if n is not a non-negative integer
 */
export function identity(n: number): Matrix;
/**
 * Build a matrix from nested rows (like `np.array([[a, b], [c, d]])`).
 * Entries are Complex [re, im] or plain real numbers.
 *   fromRows([[[1, 0], [0, 2]], [[0, -2], [1, 0]]])  // 2×2
 *   fromRows([[1], [1.46]])                          // 2×1 column
 * @param {(number | Complex)[][]} entries
 * @returns {Matrix}
 * @throws {RangeError} if rows have different lengths
 */
export function fromRows(entries: (number | Complex)[][]): Matrix;
/**
 * Entry (i, j) as [re, im].
 * @param {Matrix} A
 * @param {number} i  row, 0 ≤ i < A.rows
 * @param {number} j  column, 0 ≤ j < A.cols
 * @returns {Complex}
 * @throws {RangeError} if (i, j) is outside A
 */
export function get(A: Matrix, i: number, j: number): Complex;
/**
 * Elementwise sum A + B.
 * @param {Matrix} A
 * @param {Matrix} B  same shape as A
 * @returns {Matrix}
 * @throws {RangeError} if shapes differ
 */
export function add(A: Matrix, B: Matrix): Matrix;
/**
 * Elementwise difference A − B.
 * @param {Matrix} A
 * @param {Matrix} B  same shape as A
 * @returns {Matrix}
 * @throws {RangeError} if shapes differ
 */
export function sub(A: Matrix, B: Matrix): Matrix;
/**
 * Scalar multiple z·A.
 * @param {Matrix} A
 * @param {Complex} z
 * @returns {Matrix}
 */
export function scale(A: Matrix, z: Complex): Matrix;
/**
 * Matrix product A·B (like `np.matmul` / `A @ B`).
 * (A·B)ᵢⱼ = Σₖ Aᵢₖ Bₖⱼ
 *
 * Performance hint: loop order i → k → j reads B along its rows, which is
 * cache-friendly for row-major storage.
 *
 * @param {Matrix} A  m×n
 * @param {Matrix} B  n×p
 * @returns {Matrix}  m×p
 * @throws {RangeError} if A.cols ≠ B.rows
 */
export function matmul(A: Matrix, B: Matrix): Matrix;
/**
 * Conjugate transpose A† (QuTiP `.dag()`).
 * (A†)ᵢⱼ = (Aⱼᵢ)*
 * @param {Matrix} A  m×n
 * @returns {Matrix}  n×m
 */
export function dagger(A: Matrix): Matrix;
/**
 * Kronecker (tensor) product A ⊗ B (like `np.kron`).
 * For A (m×n) and B (p×q) the result is (m·p)×(n·q) with
 * (A ⊗ B)[i·p + k, j·q + l] = Aᵢⱼ · Bₖₗ
 * @param {Matrix} A  m×n
 * @param {Matrix} B  p×q
 * @returns {Matrix}  (m·p)×(n·q)
 */
export function kron(A: Matrix, B: Matrix): Matrix;
/**
 * Trace Tr A = Σᵢ Aᵢᵢ.
 * @param {Matrix} A  square
 * @returns {Complex}
 * @throws {RangeError} if A is not square
 */
export function trace(A: Matrix): Complex;
/**
 * Commutator [A, B] = A·B − B·A.
 * @param {Matrix} A  n×n
 * @param {Matrix} B  n×n
 * @returns {Matrix}  n×n
 * @throws {RangeError} if A and B are not square matrices of the same size
 */
export function commutator(A: Matrix, B: Matrix): Matrix;
export type Complex = import("./complex.js").Complex;
/**
 * A dense complex matrix.
 */
export type Matrix = {
    rows: number;
    cols: number;
    /**
     * length 2·rows·cols, interleaved, row-major
     */
    data: Float64Array;
};
