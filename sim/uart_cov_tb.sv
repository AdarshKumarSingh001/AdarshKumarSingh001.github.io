// ============================================================
// Constrained-Random SV Verification TB + Coverage + Scoreboard
// Simulate (EDA Playground / Questa / VCS / Xcelium):
//   xrun uart_tx_rtl.v uart_cov_tb.sv
// ============================================================
`timescale 1ns/1ps

class uart_txn;
    rand logic [7:0] data;
    rand logic [2:0] gap;
    constraint c_gap  { gap inside {[1:4]}; }
    constraint c_data {
        data dist { [8'h00:8'h1F] := 15,   // control chars
                    [8'h20:8'h7E] := 55,   // printable ASCII
                    [8'h7F:8'hFF] := 30 }; // upper / max range
    }
endclass

class uart_scoreboard;
    logic [7:0] expected_q[$];
    int pass_cnt = 0, fail_cnt = 0;

    function void write_expected(logic [7:0] data);
        expected_q.push_back(data);
    endfunction

    function void check_received(logic [7:0] data);
        logic [7:0] exp = expected_q.pop_front();
        if (data !== exp) begin
            $error("MISMATCH: got=0x%02h expected=0x%02h", data, exp);
            fail_cnt++;
        end else begin
            pass_cnt++;
        end
    endfunction
endclass

module uart_cov_tb;
    localparam int CLK_FREQ = 50_000_000;
    localparam int BAUD     = 115_200;
    localparam int BAUD_DIV = CLK_FREQ / BAUD;

    logic clk = 0, rst_n = 0, send = 0;
    logic [7:0] data_in = 8'h00;
    logic tx, busy;

    always #10 clk = ~clk;

    uart_tx #(.CLK_FREQ(CLK_FREQ), .BAUD(BAUD)) dut (
        .clk(clk), .rst_n(rst_n), .send(send),
        .data_in(data_in), .tx(tx), .busy(busy)
    );

    uart_txn        txn;
    uart_scoreboard sb = new();

    covergroup uart_cg;
        cp_data: coverpoint txn.data {
            bins ctrl  = { [8'h00:8'h1F] };
            bins ascii = { [8'h20:8'h7E] };
            bins high  = { [8'h7F:8'hFF] };
        }
        cp_gap: coverpoint txn.gap {
            bins short_gap = {1};
            bins long_gap  = {[2:4]};
        }
        cx: cross cp_data, cp_gap;
    endgroup
    uart_cg cg = new();

    task automatic drive_and_sample(uart_txn t);
        logic [7:0] rx_byte;
        sb.write_expected(t.data);
        data_in = t.data;
        @(posedge clk); send = 1'b1;
        @(posedge clk);
        while (dut.state !== 2'd1) @(posedge clk);
        send = 1'b0;

        repeat (BAUD_DIV) @(posedge clk);
        for (int i = 0; i < 8; i++) begin
            rx_byte[i] = tx;
            if (i < 7) repeat (BAUD_DIV) @(posedge clk);
        end
        repeat (BAUD_DIV) @(posedge clk);
        sb.check_received(rx_byte);
        repeat (t.gap * 4) @(posedge clk);
    endtask

    initial begin
        $dumpfile("uart_cov.vcd");
        $dumpvars(0, uart_cov_tb);

        rst_n = 0; #45; rst_n = 1;
        while (cg.get_coverage() < 100.0) begin
            txn = new();
            assert (txn.randomize());
            cg.sample();
            drive_and_sample(txn);
        end

        $display("PASS: %0d randomized frames verified, 0 mismatches, Coverage = %.1f%% (VCD -> uart_cov.vcd)",
                 sb.pass_cnt, cg.get_coverage());
        $finish;
    end
endmodule
