// ============================================================
// Self-Checking SystemVerilog Verification TB — Parameterized FIFO
// Simulate: verilator --binary --trace fifo_sv_rtl.sv fifo_sv_tb.sv && ./obj_dir/Vfifo_sv_rtl
// Or EDA Playground: Questa / VCS / Xcelium (SystemVerilog)
// ============================================================
`timescale 1ns/1ps

module fifo_sv_tb;
    localparam int DEPTH = 8;
    logic clk = 0, rst_n = 0;
    always #5 clk = ~clk;

    fifo_if #(.DEPTH(DEPTH)) bus (.clk(clk), .rst_n(rst_n));
    fifo    #(.DEPTH(DEPTH)) dut (.bus(bus));

    fifo_pkt_t ref_q[$];
    int pass_cnt = 0, fail_cnt = 0;

    task automatic do_push(input logic [7:0] val);
        @(negedge clk);
        bus.wdata = '{data: val, valid: 1'b1};
        bus.push  = 1'b1;
        bus.pop   = 1'b0;
        @(posedge clk);
        if (!bus.full) ref_q.push_back(bus.wdata);
        @(negedge clk) bus.push = 1'b0;
    endtask

    task automatic do_pop_and_check();
        fifo_pkt_t exp;
        @(negedge clk);
        bus.push = 1'b0;
        bus.pop  = 1'b1;
        @(posedge clk); #1;
        exp = ref_q.pop_front();
        if (bus.rdata !== exp) begin
            $display("FAIL: got=0x%02h exp=0x%02h", bus.rdata.data, exp.data);
            fail_cnt++;
        end else begin
            $display("PASS: popped 0x%02h matches ref_q (empty=%b)", bus.rdata.data, bus.empty);
            pass_cnt++;
        end
        @(negedge clk) bus.pop = 1'b0;
    endtask

    initial begin
        $dumpfile("fifo_sv.vcd");
        $dumpvars(0, fifo_sv_tb);

        bus.push = 0; bus.pop = 0; bus.wdata = '0;
        rst_n = 0; repeat (2) @(posedge clk); rst_n = 1;

        assert (bus.empty === 1'b1) else $error("Expected empty after reset");
        for (int i = 0; i < DEPTH; i++) do_push(8'h30 + i[7:0]);
        assert (bus.full  === 1'b1) else $error("Expected full at depth %0d", DEPTH);

        for (int i = 0; i < DEPTH; i++) do_pop_and_check();
        assert (bus.empty === 1'b1) else $error("Expected empty after full drain");

        $display("SUMMARY: %0d SV FIFO checks passed, %0d failed (VCD -> fifo_sv.vcd)", pass_cnt, fail_cnt);
        $finish;
    end
endmodule
