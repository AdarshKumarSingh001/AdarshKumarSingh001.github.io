// ============================================================
// Parameterized Synchronous FIFO — rebuilt in SystemVerilog
// Portfolio project: "Parameterized FIFO (SV)" (Beginner)
// ============================================================
// Design decision: $clog2(DEPTH) auto-sizes pointer width for
// any depth, and always_ff (instead of always) means the tool
// warns if a non-sequential assignment ever leaks into that
// block.
// ============================================================

typedef struct packed {
    logic [7:0] data;
    logic       valid;
} fifo_pkt_t;

interface fifo_if #(parameter DEPTH=8) (input logic clk, rst_n);
    fifo_pkt_t  wdata, rdata;
    logic       push, pop, full, empty;

    modport dut (input  push, pop, wdata,
                 output full, empty, rdata);
    modport tb  (output push, pop, wdata,
                 input  full, empty, rdata);
endinterface

module fifo #(parameter DEPTH=8) (fifo_if.dut bus);
    fifo_pkt_t mem [0:DEPTH-1];
    logic [$clog2(DEPTH):0] wr_ptr, rd_ptr, count;

    always_ff @(posedge bus.clk or negedge bus.rst_n) begin
        if (!bus.rst_n) begin
            wr_ptr <= 0; rd_ptr <= 0; count <= 0;
        end else begin
            if (bus.push && !bus.full) begin
                mem[wr_ptr] <= bus.wdata;
                wr_ptr <= wr_ptr + 1; count <= count + 1;
            end
            if (bus.pop && !bus.empty) begin
                bus.rdata <= mem[rd_ptr];
                rd_ptr <= rd_ptr + 1; count <= count - 1;
            end
        end
    end
    assign bus.full  = (count == DEPTH);
    assign bus.empty = (count == 0);
endmodule


// ------------------------------------------------------------
// Directed testbench exercising push/pop through the interface
// ------------------------------------------------------------
module tb_fifo;
    logic clk = 0, rst_n = 0;
    always #5 clk = ~clk;

    fifo_if #(.DEPTH(8)) bus (.clk(clk), .rst_n(rst_n));
    fifo #(.DEPTH(8)) dut (.bus(bus));

    initial begin
        rst_n = 0; bus.push = 0; bus.pop = 0;
        @(posedge clk); rst_n = 1;

        repeat (3) begin
            @(posedge clk);
            bus.wdata.data  <= $urandom_range(0, 255);
            bus.wdata.valid <= 1;
            bus.push        <= 1;
        end
        @(posedge clk); bus.push <= 0;

        repeat (3) begin
            @(posedge clk);
            bus.pop <= 1;
        end
        @(posedge clk); bus.pop <= 0;

        #20 $finish;
    end
endmodule
