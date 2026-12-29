`timescale 1ns/1ps
// ============================================================
// Parameterized Asynchronous FIFO (CDC) — Synthesizable RTL
// Simulate: iverilog -o afifo.out async_fifo_rtl.v async_fifo_tb.v && vvp afifo.out
// ============================================================
module async_fifo #(
    parameter DATA_W = 8,
    parameter ADDR_W = 3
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

    reg  [ADDR_W:0] wbin, wgray, rbin, rgray;
    reg  [ADDR_W:0] wq1_rptr, wq2_rptr;
    reg  [ADDR_W:0] rq1_wptr, rq2_wptr;

    wire [ADDR_W:0] wbin_next  = wbin + (winc & ~wfull);
    wire [ADDR_W:0] wgray_next = (wbin_next >> 1) ^ wbin_next;
    wire [ADDR_W:0] rbin_next  = rbin + (rinc & ~rempty);
    wire [ADDR_W:0] rgray_next = (rbin_next >> 1) ^ rbin_next;

    wire wfull_val  = (wgray_next == {~wq2_rptr[ADDR_W:ADDR_W-1], wq2_rptr[ADDR_W-2:0]});
    wire rempty_val = (rgray_next == rq2_wptr);

    always @(posedge wclk or negedge wrst_n) begin
        if (!wrst_n) begin
            wbin <= 0; wgray <= 0; wfull <= 1'b0; overflow <= 1'b0;
        end else begin
            if (winc && !wfull) mem[wbin[ADDR_W-1:0]] <= wdata;
            overflow <= (winc && wfull);
            wbin     <= wbin_next;
            wgray    <= wgray_next;
            wfull    <= wfull_val;
        end
    end

    always @(posedge wclk or negedge wrst_n) begin
        if (!wrst_n) {wq2_rptr, wq1_rptr} <= 0;
        else         {wq2_rptr, wq1_rptr} <= {wq1_rptr, rgray};
    end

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

    always @(posedge rclk or negedge rrst_n) begin
        if (!rrst_n) {rq2_wptr, rq1_wptr} <= 0;
        else         {rq2_wptr, rq1_wptr} <= {rq1_wptr, wgray};
    end
endmodule
