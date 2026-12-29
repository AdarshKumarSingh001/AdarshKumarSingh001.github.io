// ============================================================
// Self-Checking Verification Testbench — 4-bit ALU
// Simulate: iverilog -o alu.out alu_rtl.v alu_tb.v && vvp alu.out
// View VCD: gtkwave alu.vcd
// ============================================================
`timescale 1ns/1ps

module alu_tb;
    localparam W = 4;
    reg  [W-1:0] a, b;
    reg  [2:0]   op;
    wire [W-1:0] result;
    wire         carry, zero;

    integer pass_cnt = 0, fail_cnt = 0;

    alu #(.W(W)) dut (
        .a(a), .b(b), .op(op),
        .result(result), .carry(carry), .zero(zero)
    );

    // Independent golden reference check
    task run_vec(input [2:0] t_op, input [W-1:0] t_a, input [W-1:0] t_b, input [23:0] label);
        reg [W:0] exp;
        reg       exp_zero;
        begin
            op = t_op; a = t_a; b = t_b;
            #10;
            case (t_op)
                3'b000: exp = t_a + t_b;
                3'b001: exp = t_a - t_b;
                3'b010: exp = {1'b0, t_a & t_b};
                3'b011: exp = {1'b0, t_a | t_b};
                3'b100: exp = {1'b0, t_a ^ t_b};
                default: exp = 0;
            endcase
            exp_zero = (exp[W-1:0] == 0);
            if (result !== exp[W-1:0] || carry !== exp[W] || zero !== exp_zero) begin
                $display("FAIL [%s] a=%0d b=%0d got=%0d(c=%b,z=%b) exp=%0d(c=%b,z=%b)",
                         label, t_a, t_b, result, carry, zero, exp[W-1:0], exp[W], exp_zero);
                fail_cnt = fail_cnt + 1;
            end else begin
                $display("PASS [%s] a=%0d b=%0d -> res=%0d carry=%b zero=%b",
                         label, t_a, t_b, result, carry, zero);
                pass_cnt = pass_cnt + 1;
            end
        end
    endtask

    initial begin
        $dumpfile("alu.vcd");
        $dumpvars(0, alu_tb);

        run_vec(3'b000, 4'd9,  4'd5, "ADD");
        run_vec(3'b001, 4'd9,  4'd5, "SUB");
        run_vec(3'b010, 4'd9,  4'd5, "AND");
        run_vec(3'b011, 4'd9,  4'd5, "OR ");
        run_vec(3'b100, 4'd9,  4'd5, "XOR");
        run_vec(3'b000, 4'd15, 4'd3, "CAR"); // Carry-out edge case
        run_vec(3'b001, 4'd7,  4'd7, "ZRO"); // Zero flag edge case

        $display("SUMMARY: %0d passed, %0d failed (VCD -> alu.vcd)", pass_cnt, fail_cnt);
        if (fail_cnt != 0) $fatal(1, "ALU verification failed");
        $finish;
    end
endmodule
