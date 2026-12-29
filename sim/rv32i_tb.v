// ============================================================
// Self-Checking Verification TB — RV32I Single-Cycle Processor
// Simulate: iverilog -o rv32i.out rv32i_single_cycle.v rv32i_tb.v && vvp rv32i.out
// View VCD: gtkwave rv32i.vcd
// ============================================================
`timescale 1ns/1ps

module rv32i_tb;
    reg         clk = 0, rst_n = 0;
    wire [31:0] pc_out, alu_result_out;
    integer     i, fail_cnt = 0;

    Single_Cycle_Top dut (
        .clk(clk), .rst_n(rst_n),
        .pc_out(pc_out), .alu_result_out(alu_result_out)
    );

    always #5 clk = ~clk;

    initial begin
        $dumpfile("rv32i.vcd");
        $dumpvars(0, rv32i_tb);

        for (i = 0; i < 32; i = i + 1)  dut.registers[i] = 32'd0;
        for (i = 0; i < 256; i = i + 1) begin dut.imem[i] = 32'h00000013; dut.dmem[i] = 32'd0; end

        // Seed operands: x1 = 5, x2 = 3
        dut.registers[1] = 32'd5;
        dut.registers[2] = 32'd3;

        // Program:
        // [0] add x3, x1, x2   -> x3 = 8  (0x002081B3)
        // [1] sw  x3, 4(x0)    -> mem[1] = 8 (0x00302223)
        // [2] lw  x5, 4(x0)    -> x5 = 8  (0x00402283)
        // [3] sub x6, x3, x5   -> x6 = 0  (0x40518333)
        // [4] beq x3, x5, +8   -> PC jumps 16 -> 24 (0x00518463)
        dut.imem[0] = 32'h002081B3;
        dut.imem[1] = 32'h00302223;
        dut.imem[2] = 32'h00402283;
        dut.imem[3] = 32'h40518333;
        dut.imem[4] = 32'h00518463;

        rst_n = 0; @(posedge clk); #1;
        rst_n = 1;

        // Cycle 1: ADD x3, x1, x2
        @(posedge clk); #1;
        $display("PC_out       = %0d | registers[3] = %0d", pc_out, dut.registers[3]);
        if (dut.registers[3] !== 32'd8) fail_cnt = fail_cnt + 1;

        // Cycle 2: SW x3, 4(x0)
        @(posedge clk); #1;
        if (dut.dmem[1] !== 32'd8) fail_cnt = fail_cnt + 1;

        // Cycle 3: LW x5, 4(x0)
        @(posedge clk); #1;
        if (dut.registers[5] !== 32'd8) fail_cnt = fail_cnt + 1;

        // Cycle 4: SUB x6, x3, x5
        @(posedge clk); #1;
        if (dut.registers[6] !== 32'd0) fail_cnt = fail_cnt + 1;

        // Cycle 5: BEQ x3, x5, +8 (PC 16 -> 24)
        @(posedge clk); #1;
        if (pc_out !== 32'd24) fail_cnt = fail_cnt + 1;

        if (fail_cnt == 0)
            $display("PASS: ADD (x3=8), SW/LW (x5=8), SUB (x6=0), BEQ (PC=24) verified (VCD -> rv32i.vcd)");
        else
            $fatal(1, "RV32I verification failed (%0d errors)", fail_cnt);
        $finish;
    end
endmodule
