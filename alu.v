// ============================================================
// 4-bit ALU — combinational, five ops, carry + zero flags
// Portfolio project: "4-bit ALU" (Beginner)
// ============================================================
// Design decision: uses a W+1-bit intermediate wire to capture
// carry-out without truncating the result first — avoids the
// classic silent-carry bug in chained arithmetic.
// ============================================================

module alu #(parameter W = 4) (
    input  [W-1:0] a, b,
    input  [2:0]   op,
    output [W-1:0] result,
    output         carry, zero
);
    reg [W:0] full;

    always @(*) begin
        full = 0;
        case (op)
            3'b000: full = a + b;
            3'b001: full = a - b;
            3'b010: full = a & b;
            3'b011: full = a | b;
            3'b100: full = a ^ b;
            default: full = 0;
        endcase
    end

    assign result = full[W-1:0];
    assign carry  = full[W];
    assign zero   = (result == 0);
endmodule


// ------------------------------------------------------------
// Self-checking testbench
// ------------------------------------------------------------
module tb_alu;
    parameter W = 4;
    reg  [W-1:0] a, b;
    reg  [2:0]   op;
    wire [W-1:0] result;
    wire         carry, zero;

    alu #(.W(W)) dut (.a(a), .b(b), .op(op), .result(result), .carry(carry), .zero(zero));

    task check(input [W-1:0] exp_result, input exp_carry);
        begin
            if (result !== exp_result || carry !== exp_carry)
                $display("FAIL: op=%0b a=%0d b=%0d got=result=%0d,carry=%0b expected=result=%0d,carry=%0b",
                          op, a, b, result, carry, exp_result, exp_carry);
            else
                $display("PASS: op=%0b a=%0d b=%0d -> result=%0d carry=%0b", op, a, b, result, carry);
        end
    endtask

    initial begin
        a = 9; b = 5;
        op = 3'b000; #1 check(4'd14, 1'b0); // ADD: 9+5=14, fits in 4 bits, no carry
        op = 3'b001; #1 check(4'd4,  1'b0); // SUB
        op = 3'b010; #1 check(4'd1,  1'b0); // AND
        op = 3'b011; #1 check(4'd13, 1'b0); // OR
        op = 3'b100; #1 check(4'd12, 1'b0); // XOR
        $finish;
    end
endmodule
