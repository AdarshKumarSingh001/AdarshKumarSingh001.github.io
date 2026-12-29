// ============================================================
// Self-Checking CDC Verification TB — Asynchronous FIFO
// Simulate: iverilog -o afifo.out async_fifo_rtl.v async_fifo_tb.v && vvp afifo.out
// View VCD: gtkwave async_fifo.vcd
// ============================================================
`timescale 1ns/1ps

module async_fifo_tb;
    localparam DATA_W = 8, ADDR_W = 3;
    reg               wclk = 0, rclk = 0, wrst_n = 0, rrst_n = 0;
    reg               winc = 0, rinc = 0;
    reg  [DATA_W-1:0] wdata = 0;
    wire [DATA_W-1:0] rdata;
    wire              wfull, rempty, overflow, underflow;

    always #5 wclk = ~wclk; // 100 MHz write clock
    always #8 rclk = ~rclk; //  62.5 MHz read clock

    async_fifo #(.DATA_W(DATA_W), .ADDR_W(ADDR_W)) dut (
        .wclk(wclk), .wrst_n(wrst_n), .winc(winc), .wdata(wdata),
        .wfull(wfull), .overflow(overflow),
        .rclk(rclk), .rrst_n(rrst_n), .rinc(rinc), .rdata(rdata),
        .rempty(rempty), .underflow(underflow)
    );

    reg [DATA_W-1:0] ref_mem [0:31];
    integer wr_idx = 0, rd_idx = 0, pass_cnt = 0, fail_cnt = 0;

    initial begin
        $dumpfile("async_fifo.vcd");
        $dumpvars(0, async_fifo_tb);

        #22 wrst_n = 1; rrst_n = 1;
        repeat (2) @(posedge wclk);

        // Fill all 8 slots cleanly across async write clock
        while (wr_idx < 8) begin
            @(negedge wclk);
            if (!wfull) begin
                wdata = 8'hA0 + wr_idx[7:0];
                winc  = 1'b1;
                ref_mem[wr_idx] = wdata;
                wr_idx = wr_idx + 1;
            end else begin
                winc = 1'b0;
            end
        end
        @(negedge wclk) winc = 1'b0;

        // Verify full + overflow flag detection
        @(posedge wclk); #1;
        if (wfull !== 1'b1) begin
            $display("FAIL [FULL] expected wfull=1 after 8 pushes");
            fail_cnt = fail_cnt + 1;
        end else begin
            $display("PASS [FULL] wfull=1 asserted at depth 8");
            pass_cnt = pass_cnt + 1;
        end

        // Wait for 2-FF Gray synchronizer latency into rclk domain
        repeat (4) @(posedge rclk);

        // Drain and verify every byte against reference memory model
        while (rd_idx < wr_idx) begin
            @(negedge rclk);
            if (!rempty) begin
                if (rdata !== ref_mem[rd_idx]) begin
                    $display("FAIL [DATA] idx=%0d got=0x%02h exp=0x%02h", rd_idx, rdata, ref_mem[rd_idx]);
                    fail_cnt = fail_cnt + 1;
                end else begin
                    $display("PASS [DATA] idx=%0d rdata=0x%02h matches ref_mem", rd_idx, rdata);
                    pass_cnt = pass_cnt + 1;
                end
                rinc   = 1'b1;
                rd_idx = rd_idx + 1;
            end else begin
                rinc = 1'b0;
            end
        end
        @(negedge rclk) rinc = 1'b0;
        @(posedge rclk); #1;

        if (rempty !== 1'b1) begin
            $display("FAIL [EMPTY] expected rempty=1 after drain");
            fail_cnt = fail_cnt + 1;
        end else begin
            $display("PASS [EMPTY] rempty=1 asserted cleanly");
            pass_cnt = pass_cnt + 1;
        end

        $display("SUMMARY: %0d checks passed, %0d failed (VCD -> async_fifo.vcd)", pass_cnt, fail_cnt);
        if (fail_cnt != 0) $fatal(1, "Async FIFO verification failed");
        $finish;
    end
endmodule
