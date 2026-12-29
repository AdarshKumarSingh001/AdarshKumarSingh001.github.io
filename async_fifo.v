// ============================================================
// Parameterized Asynchronous FIFO (CDC) — Verilog
// Portfolio project: "Asynchronous FIFO (CDC)" (Hard)
// ============================================================
// Design decision: Convert binary pointers to Gray code before
// crossing clock domains through two-flop synchronizers so at
// most one bit changes per cycle — preventing multi-bit CDC
// metastability corruption on full/empty flag generation.
// ============================================================

module async_fifo #(
    parameter DATA_W = 8,
    parameter ADDR_W = 3          // DEPTH = 2^ADDR_W = 8
) (
    input  wire              wclk, wrst_n, winc,
    input  wire [DATA_W-1:0] wdata,
    output reg               wfull,
    output reg               overflow,

    input  wire              rclk, rrst_n, rinc,
    output wire [DATA_W-1:0] rdata,
    output reg               rempty,
    output reg               underflow
);
    localparam DEPTH = (1 << ADDR_W);
    reg [DATA_W-1:0] mem [0:DEPTH-1];

    // Binary & Gray-coded pointers (extra MSB for wrap detection)
    reg  [ADDR_W:0] wbin, wgray, rbin, rgray;
    reg  [ADDR_W:0] wq1_rptr, wq2_rptr;
    reg  [ADDR_W:0] rq1_wptr, rq2_wptr;

    wire [ADDR_W:0] wbin_next  = wbin + (winc & ~wfull);
    wire [ADDR_W:0] wgray_next = (wbin_next >> 1) ^ wbin_next;
    wire [ADDR_W:0] rbin_next  = rbin + (rinc & ~rempty);
    wire [ADDR_W:0] rgray_next = (rbin_next >> 1) ^ rbin_next;

    wire wfull_val  = (wgray_next == {~wq2_rptr[ADDR_W:ADDR_W-1], wq2_rptr[ADDR_W-2:0]});
    wire rempty_val = (rgray_next == rq2_wptr);

    // Write clock domain
    always @(posedge wclk or negedge wrst_n) begin
        if (!wrst_n) begin
            wbin <= 0; wgray <= 0; wfull <= 1'b0; overflow <= 1'b0;
        end else begin
            if (winc && !wfull)
                mem[wbin[ADDR_W-1:0]] <= wdata;
            overflow <= (winc && wfull);
            wbin     <= wbin_next;
            wgray    <= wgray_next;
            wfull    <= wfull_val;
        end
    end

    // Two-flop synchronizer: rgray -> wclk domain
    always @(posedge wclk or negedge wrst_n) begin
        if (!wrst_n) {wq2_rptr, wq1_rptr} <= 0;
        else         {wq2_rptr, wq1_rptr} <= {wq1_rptr, rgray};
    end

    // Read clock domain
    assign rdata = mem[rbin[ADDR_W-1:0]];
    always @(posedge rclk or negedge rrst_n) begin
        if (!rrst_n) begin
            rbin <= 0; rgray <= 0; rempty <= 1'b1; underflow <= 1'b0;
        end else begin
            underflow <= (rinc && rempty);
            rbin      <= rbin_next;
            rgray     <= rgray_next;
            rempty    <= rempty_val;
        end
    end

    // Two-flop synchronizer: wgray -> rclk domain
    always @(posedge rclk or negedge rrst_n) begin
        if (!rrst_n) {rq2_wptr, rq1_wptr} <= 0;
        else         {rq2_wptr, rq1_wptr} <= {rq1_wptr, wgray};
    end
endmodule


// ------------------------------------------------------------
// Self-checking Verilog testbench with reference memory model
// ------------------------------------------------------------
module tb_async_fifo;
    localparam DATA_W = 8, ADDR_W = 3;
    reg wclk = 0, rclk = 0, wrst_n = 0, rrst_n = 0;
    reg winc = 0, rinc = 0;
    reg [DATA_W-1:0] wdata = 0;
    wire [DATA_W-1:0] rdata;
    wire wfull, rempty, overflow, underflow;

    always #5 wclk = ~wclk;   // 100 MHz write domain
    always #8 rclk = ~rclk;   //  62.5 MHz read domain

    async_fifo #(.DATA_W(DATA_W), .ADDR_W(ADDR_W)) dut (
        .wclk(wclk), .wrst_n(wrst_n), .winc(winc), .wdata(wdata),
        .wfull(wfull), .overflow(overflow),
        .rclk(rclk), .rrst_n(rrst_n), .rinc(rinc), .rdata(rdata),
        .rempty(rempty), .underflow(underflow)
    );

    reg [DATA_W-1:0] ref_mem [0:31];
    integer wr_idx = 0, rd_idx = 0, errors = 0;

    initial begin
        #20 wrst_n = 1; rrst_n = 1;

        // Directed burst fill across asynchronous clock domains
        repeat (8) begin
            @(posedge wclk);
            if (!wfull) begin
                wdata = 8'hA0 + wr_idx[7:0];
                winc  = 1'b1;
                ref_mem[wr_idx] = wdata;
                wr_idx = wr_idx + 1;
            end
        end
        @(posedge wclk) winc = 1'b0;

        // Drain and compare against reference memory model
        repeat (16) begin
            @(posedge rclk);
            if (!rempty) begin
                if (rdata !== ref_mem[rd_idx]) begin
                    $display("FAIL idx=%0d got=%0h exp=%0h", rd_idx, rdata, ref_mem[rd_idx]);
                    errors = errors + 1;
                end
                rinc   = 1'b1;
                rd_idx = rd_idx + 1;
            end else begin
                rinc = 1'b0;
            end
        end

        if (errors == 0 && rd_idx == wr_idx)
            $display("PASS: %0d async CDC transfers verified", rd_idx);
        $finish;
    end
endmodule
