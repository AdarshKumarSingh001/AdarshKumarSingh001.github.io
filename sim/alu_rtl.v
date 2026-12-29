`timescale 1ns/1ps
// ============================================================
// 4-bit Parameterized ALU — Synthesizable RTL
// Simulate: iverilog -o alu.out alu_rtl.v alu_tb.v && vvp alu.out
// ============================================================
module alu #(parameter W = 4) (
    input  wire [W-1:0] a, b,
    input  wire [2:0]   op,
    output wire [W-1:0] result,
    output wire         carry,
    output wire         zero
);
    reg [W:0] full;

    always @(*) begin
        full = {(W+1){1'b0}};
        case (op)
            3'b000: full = a + b;           // ADD
            3'b001: full = a - b;           // SUB
            3'b010: full = {1'b0, a & b};   // AND
            3'b011: full = {1'b0, a | b};   // OR
            3'b100: full = {1'b0, a ^ b};   // XOR
            default: full = {(W+1){1'b0}};
        endcase
    end

    assign result = full[W-1:0];
    assign carry  = full[W];
    assign zero   = (result == {W{1'b0}});
endmodule
