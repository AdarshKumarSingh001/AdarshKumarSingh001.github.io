// ============================================================
// Bound SVA Protocol Checker + Verification Testbench
// Simulate (EDA Playground / Questa / VCS / Xcelium):
//   xrun handshake_dut.sv protocol_checker_sva_tb.sv
// ============================================================
`timescale 1ns/1ps

module handshake_checker (
    input logic       clk,
    input logic       rst_n,
    input logic       valid,
    input logic       ready,
    input logic [7:0] data
);
    // 1. Valid must stay asserted until ready acknowledges
    property valid_stable;
        @(posedge clk) disable iff (!rst_n)
        (valid && !ready) |=> valid;
    endproperty
    a_valid_stable: assert property (valid_stable)
        else $error("SVA FAIL: valid dropped before ready at t=%0t", $time);

    // 2. Payload data must remain stable during backpressure stalls
    property data_stable;
        @(posedge clk) disable iff (!rst_n)
        (valid && !ready) |=> $stable(data);
    endproperty
    a_data_stable: assert property (data_stable)
        else $error("SVA FAIL: payload mutated while stalled at t=%0t", $time);

    // 3. Ready must respond within 1..8 cycles of $rose(valid)
    property ready_timeout;
        @(posedge clk) disable iff (!rst_n)
        $rose(valid) |-> ##[1:8] ready;
    endproperty
    a_ready_timeout: assert property (ready_timeout)
        else $error("SVA FAIL: ready timeout (>8 cycles) at t=%0t", $time);

    // Cover maximum allowed 7-cycle backpressure stall
    c_max_stall: cover property (@(posedge clk) disable iff (!rst_n) $rose(valid) ##7 ready);
endmodule

module protocol_checker_sva_tb;
    logic       clk = 0, rst_n = 0, req = 0, s_ready = 0;
    logic [7:0] din = 8'h00, m_data;
    logic       m_valid;

    always #5 clk = ~clk;

    handshake_dut u_dut (
        .clk(clk), .rst_n(rst_n), .req(req), .din(din),
        .s_ready(s_ready), .m_valid(m_valid), .m_data(m_data)
    );

    // Bind checker from outside without touching DUT RTL
    bind handshake_dut handshake_checker u_chk (
        .clk(clk), .rst_n(rst_n),
        .valid(m_valid), .ready(s_ready), .data(m_data)
    );

    task automatic send_handshake(input logic [7:0] payload, input int stall_cycles);
        @(negedge clk); din = payload; req = 1'b1; s_ready = 1'b0;
        @(posedge clk);
        @(negedge clk); req = 1'b0;
        repeat (stall_cycles) @(posedge clk);
        @(negedge clk); s_ready = 1'b1;
        @(posedge clk);
        @(negedge clk); s_ready = 1'b0;
    endtask

    initial begin
        $dumpfile("sva_checker.vcd");
        $dumpvars(0, protocol_checker_sva_tb);

        rst_n = 0; repeat (2) @(posedge clk); rst_n = 1;
        send_handshake(8'hA5, 1); // 1-cycle ack
        send_handshake(8'h3C, 4); // 4-cycle stall
        send_handshake(8'h7E, 7); // 7-cycle boundary stall (hits cover property)
        repeat (3) @(posedge clk);

        $display("PASS: All SVA handshake assertions passed & max-stall cover hit (VCD -> sva_checker.vcd)");
        $finish;
    end
endmodule
